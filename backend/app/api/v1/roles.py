from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import Optional
from app.core.database import get_db
from app.core.cache import get_cache, set_cache
from app.models import Role, CityRoleMetrics, City
from app.schemas.role import (
    RoleResponse,
    RolesListResponse,
    TopRoleResponse,
    CityRolesResponse,
    RelevanceBreakdown,
    RoleDetailResponse,
    RoleCityData,
    RoleMetricsResponse,
    RoleMetricItem,
    CategoryMetricItem
)

router = APIRouter()


@router.get("", response_model=RolesListResponse)
def list_roles(
    category: Optional[str] = None,
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db)
):
    """Get canonical role taxonomy"""
    cache_key = f"roles:list:{category}:{limit}"
    cached = get_cache(cache_key)
    if cached:
        return cached

    query = db.query(Role)
    if category:
        query = query.filter(Role.category == category)

    roles_data = query.order_by(Role.category, Role.display_order, Role.normalized_title).limit(limit).all()

    roles = [RoleResponse.model_validate(role) for role in roles_data]
    response = RolesListResponse(roles=roles, total_count=len(roles))

    set_cache(cache_key, response.model_dump())
    return response


@router.get("/metrics", response_model=RoleMetricsResponse)
def list_role_metrics(
    category: Optional[str] = None,
    limit: int = Query(default=500, ge=1, le=2000),
    db: Session = Depends(get_db)
):
    """Get role and category summaries from computed metrics"""
    cache_key = f"roles:metrics:{category}:{limit}"
    cached = get_cache(cache_key)
    if cached:
        return cached

    roles_query = db.query(
        CityRoleMetrics.role_normalized,
        CityRoleMetrics.category,
        func.sum(CityRoleMetrics.job_count).label("total_jobs")
    )

    if category:
        roles_query = roles_query.filter(CityRoleMetrics.category == category)

    roles_query = roles_query.group_by(
        CityRoleMetrics.role_normalized,
        CityRoleMetrics.category
    ).order_by(
        func.sum(CityRoleMetrics.job_count).desc()
    ).limit(limit)

    roles_data = roles_query.all()
    roles = [
        RoleMetricItem(
            role=role,
            category=role_category,
            total_jobs=int(total_jobs) if total_jobs else 0
        )
        for role, role_category, total_jobs in roles_data
    ]

    categories_query = db.query(
        CityRoleMetrics.category,
        func.sum(CityRoleMetrics.job_count).label("total_jobs")
    ).group_by(
        CityRoleMetrics.category
    ).order_by(
        func.sum(CityRoleMetrics.job_count).desc()
    )

    categories_data = categories_query.all()
    categories = [
        CategoryMetricItem(
            category=category_name,
            total_jobs=int(total_jobs) if total_jobs else 0
        )
        for category_name, total_jobs in categories_data
    ]

    response = RoleMetricsResponse(
        roles=roles,
        categories=categories,
        total_count=len(roles)
    )
    set_cache(cache_key, response.model_dump())
    return response


@router.get("/cities/{city_slug}/roles", response_model=CityRolesResponse)
def get_city_roles(
    city_slug: str,
    category: Optional[str] = None,
    limit: int = Query(default=20, ge=1, le=100),
    sort: str = Query(default="relevance", regex="^(relevance|count|salary)$"),
    db: Session = Depends(get_db)
):
    """Get top roles for a specific city with relevance scores"""
    cache_key = f"roles:city:{city_slug}:{category}:{limit}:{sort}"
    cached = get_cache(cache_key)
    if cached:
        return cached

    query = db.query(CityRoleMetrics).filter(CityRoleMetrics.city_slug == city_slug)

    if category:
        query = query.filter(CityRoleMetrics.category == category)

    # Apply sorting
    if sort == "relevance":
        query = query.order_by(CityRoleMetrics.relevance_score.desc())
    elif sort == "count":
        query = query.order_by(CityRoleMetrics.job_count.desc())
    elif sort == "salary":
        query = query.order_by(CityRoleMetrics.salary_median.desc().nullslast())

    roles_data = query.limit(limit).all()

    if not roles_data:
        response = CityRolesResponse(city_slug=city_slug, roles=[], total_count=0)
        set_cache(cache_key, response.model_dump())
        return response

    roles = []
    for role_metric in roles_data:
        breakdown = RelevanceBreakdown(
            volume_score=role_metric.volume_score,
            share_score=role_metric.share_score,
            growth_score=role_metric.growth_score,
            salary_score=role_metric.salary_score
        )
        roles.append(TopRoleResponse(
            rank=role_metric.rank,
            role=role_metric.role_normalized,
            category=role_metric.category,
            relevance_score=role_metric.relevance_score,
            job_count=role_metric.job_count,
            job_share=role_metric.job_share,
            trend_6m=role_metric.trend_6m,
            salary_median=role_metric.salary_median,
            breakdown=breakdown
        ))

    response = CityRolesResponse(city_slug=city_slug, roles=roles, total_count=len(roles))
    set_cache(cache_key, response.model_dump())
    return response


@router.get("/{role_slug}", response_model=RoleDetailResponse)
def get_role_detail(
    role_slug: str,
    db: Session = Depends(get_db)
):
    """Get detailed information about a role across all cities"""
    cache_key = f"roles:detail:{role_slug}"
    cached = get_cache(cache_key)
    if cached:
        return cached

    # Get role from normalized title (slug format)
    # Convert slug back to title: "teaching-assistant" -> "Teaching Assistant"
    role_title = role_slug.replace("-", " ").title()

    try:
        # First try exact case-insensitive match
        role_metrics = (
            db.query(CityRoleMetrics, City)
            .join(City, CityRoleMetrics.city_slug == City.slug)
            .filter(CityRoleMetrics.role_normalized.ilike(role_title))
            .order_by(CityRoleMetrics.job_count.desc())
            .all()
        )

        # If no exact match, try with wildcards (for roles with special chars)
        if not role_metrics:
            role_metrics = (
                db.query(CityRoleMetrics, City)
                .join(City, CityRoleMetrics.city_slug == City.slug)
                .filter(CityRoleMetrics.role_normalized.ilike(f"%{role_title}%"))
                .order_by(CityRoleMetrics.job_count.desc())
                .limit(20)
                .all()
            )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")

    if not role_metrics:
        # Get sample roles to help debug
        try:
            sample_roles = db.query(CityRoleMetrics.role_normalized).distinct().limit(10).all()
            sample_list = [r[0] for r in sample_roles if r[0]]
            sample_msg = f". Sample available roles: {', '.join(sample_list[:5])}" if sample_list else ""
        except Exception:
            sample_msg = ""

        raise HTTPException(
            status_code=404,
            detail=f"Role '{role_title}' not found. Tried: {role_slug} -> {role_title}{sample_msg}"
        )

    try:
        # Aggregate data
        total_jobs = sum(metric.job_count for metric, _ in role_metrics)
        salaries = [metric.salary_median for metric, _ in role_metrics if metric.salary_median]
        avg_salary = sum(salaries) / len(salaries) if salaries else None

        trends = [metric.trend_6m for metric, _ in role_metrics if metric.trend_6m is not None]
        overall_trend = sum(trends) / len(trends) if trends else None

        # Get category from first result
        category = role_metrics[0][0].category
        # Use the actual role name from the database
        actual_role_name = role_metrics[0][0].role_normalized

        # Build city data list
        cities = []
        for metric, city in role_metrics:
            cities.append(RoleCityData(
                city_slug=city.slug,
                city_name=city.name,
                job_count=metric.job_count,
                job_share=metric.job_share,
                relevance_score=metric.relevance_score,
                salary_median=metric.salary_median,
                trend_6m=metric.trend_6m
            ))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error processing role data: {str(e)}")

    response = RoleDetailResponse(
        role=actual_role_name,
        category=category,
        total_jobs=total_jobs,
        avg_salary=avg_salary,
        overall_trend_6m=overall_trend,
        cities=cities
    )

    set_cache(cache_key, response.model_dump())
    return response
