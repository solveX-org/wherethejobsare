from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional
from app.core.database import get_db
from app.core.cache import get_cache, set_cache
from app.models import City, CityMetrics, CityRoleMetrics
from app.schemas.compare import CompareResponse, CitySummary
from app.schemas.role import TopRoleResponse, RelevanceBreakdown

router = APIRouter()


def generate_insight(city_a_data: dict, city_b_data: dict, filter_role: Optional[str] = None) -> str:
    """Generate comparison insight sentence"""
    city_a_name = city_a_data['name']
    city_b_name = city_b_data['name']

    if filter_role:
        # Role-specific insight
        a_has_role = any(r['role'] == filter_role for r in city_a_data['top_roles'])
        b_has_role = any(r['role'] == filter_role for r in city_b_data['top_roles'])

        if a_has_role and b_has_role:
            a_role = next(r for r in city_a_data['top_roles'] if r['role'] == filter_role)
            b_role = next(r for r in city_b_data['top_roles'] if r['role'] == filter_role)

            if a_role['relevance_score'] > b_role['relevance_score']:
                return f"{filter_role} roles are more in-demand in {city_a_name} (relevance: {a_role['relevance_score']:.1f}) compared to {city_b_name} ({b_role['relevance_score']:.1f})."
            else:
                return f"{filter_role} roles are more in-demand in {city_b_name} (relevance: {b_role['relevance_score']:.1f}) compared to {city_a_name} ({a_role['relevance_score']:.1f})."
        elif a_has_role:
            return f"{filter_role} roles appear in {city_a_name}'s top roles but not in {city_b_name}'s."
        elif b_has_role:
            return f"{filter_role} roles appear in {city_b_name}'s top roles but not in {city_a_name}'s."
        else:
            return f"{filter_role} roles do not appear in the top roles for either city."

    # General insight (no filter)
    a_top = city_a_data['top_roles'][0]['role'] if city_a_data['top_roles'] else None
    b_top = city_b_data['top_roles'][0]['role'] if city_b_data['top_roles'] else None

    if a_top and b_top:
        if a_top == b_top:
            return f"Both {city_a_name} and {city_b_name} have {a_top} as their most in-demand role."
        else:
            return f"{city_a_name}'s top role is {a_top}, while {city_b_name}'s is {b_top}."

    return f"Comparing {city_a_name} and {city_b_name}."


@router.get("", response_model=CompareResponse)
def compare_cities(
    cityA: str = Query(..., description="First city slug"),
    cityB: str = Query(..., description="Second city slug"),
    filter: Optional[str] = Query(None, description="Filter by role or category"),
    limit: int = Query(default=5, ge=1, le=20),
    db: Session = Depends(get_db)
):
    """Compare two cities side-by-side"""
    cache_key = f"compare:{cityA}:{cityB}:{filter}:{limit}"
    cached = get_cache(cache_key)
    if cached:
        return cached

    # Validate cities exist
    city_a = db.query(City).filter(City.slug == cityA).first()
    city_b = db.query(City).filter(City.slug == cityB).first()

    if not city_a:
        raise HTTPException(status_code=404, detail=f"City '{cityA}' not found")
    if not city_b:
        raise HTTPException(status_code=404, detail=f"City '{cityB}' not found")

    # Get metrics
    metrics_a = db.query(CityMetrics).filter(CityMetrics.city_slug == cityA).first()
    metrics_b = db.query(CityMetrics).filter(CityMetrics.city_slug == cityB).first()

    if not metrics_a or not metrics_b:
        raise HTTPException(status_code=404, detail="City metrics not available for comparison")

    # Helper function to get city roles
    def get_city_roles(city_slug: str) -> list:
        query = db.query(CityRoleMetrics).filter(CityRoleMetrics.city_slug == city_slug)

        if filter:
            # Filter by role or category
            query = query.filter(
                (CityRoleMetrics.role_normalized == filter) |
                (CityRoleMetrics.category == filter)
            )

        roles_data = query.order_by(CityRoleMetrics.relevance_score.desc()).limit(limit).all()

        roles = []
        for rm in roles_data:
            breakdown = RelevanceBreakdown(
                volume_score=rm.volume_score,
                share_score=rm.share_score,
                growth_score=rm.growth_score,
                salary_score=rm.salary_score
            )
            roles.append(TopRoleResponse(
                rank=rm.rank,
                role=rm.role_normalized,
                category=rm.category,
                relevance_score=rm.relevance_score,
                job_count=rm.job_count,
                job_share=rm.job_share,
                trend_6m=rm.trend_6m,
                salary_median=rm.salary_median,
                breakdown=breakdown
            ))
        return roles

    # Get top roles for both cities
    roles_a = get_city_roles(cityA)
    roles_b = get_city_roles(cityB)

    # Build response
    city_a_summary = CitySummary(
        slug=city_a.slug,
        name=city_a.name,
        total_jobs=metrics_a.total_jobs,
        top_roles=roles_a
    )

    city_b_summary = CitySummary(
        slug=city_b.slug,
        name=city_b.name,
        total_jobs=metrics_b.total_jobs,
        top_roles=roles_b
    )

    # Generate insight
    insight = generate_insight(
        {'name': city_a.name, 'top_roles': [r.model_dump() for r in roles_a]},
        {'name': city_b.name, 'top_roles': [r.model_dump() for r in roles_b]},
        filter
    )

    response = CompareResponse(
        city_a=city_a_summary,
        city_b=city_b_summary,
        insight=insight
    )

    set_cache(cache_key, response.model_dump())
    return response
