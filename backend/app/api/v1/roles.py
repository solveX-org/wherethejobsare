from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional
from app.core.database import get_db
from app.core.cache import get_cache, set_cache
from app.models import Role, CityRoleMetrics
from app.schemas.role import (
    RoleResponse,
    RolesListResponse,
    TopRoleResponse,
    CityRolesResponse,
    RelevanceBreakdown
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
        raise HTTPException(status_code=404, detail=f"No role data found for city '{city_slug}'")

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
