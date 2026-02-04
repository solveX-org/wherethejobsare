from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_, func
from typing import List
from app.core.database import get_db
from app.core.cache import get_cache, set_cache
from app.models import City, Role, CityRoleMetrics, CityMetrics
from pydantic import BaseModel

router = APIRouter()


class CitySearchResult(BaseModel):
    type: str = "city"
    slug: str
    name: str
    total_jobs: int


class RoleSearchResult(BaseModel):
    type: str = "role"
    slug: str
    name: str
    category: str
    total_jobs: int


class CategorySearchResult(BaseModel):
    type: str = "category"
    name: str
    total_jobs: int


class SearchResponse(BaseModel):
    cities: List[CitySearchResult]
    roles: List[RoleSearchResult]
    categories: List[CategorySearchResult]
    total_count: int


@router.get("", response_model=SearchResponse)
def global_search(
    q: str = Query(..., min_length=1, description="Search query"),
    limit: int = Query(default=10, ge=1, le=50),
    db: Session = Depends(get_db)
):
    """Global search across cities and roles"""
    cache_key = f"search:{q}:{limit}"
    cached = get_cache(cache_key)
    if cached:
        return cached

    search_term = f"%{q.lower()}%"

    # Search cities (join with CityMetrics to get total_jobs)
    cities_query = db.query(City, CityMetrics).join(
        CityMetrics,
        City.slug == CityMetrics.city_slug,
        isouter=True
    ).filter(
        or_(
            func.lower(City.name).like(search_term),
            func.lower(City.slug).like(search_term)
        )
    ).limit(limit)

    cities_data = cities_query.all()
    cities = [
        CitySearchResult(
            slug=city.slug,
            name=city.name,
            total_jobs=metrics.total_jobs if metrics else 0
        )
        for city, metrics in cities_data
    ]

    # Search roles
    roles_query = db.query(
        Role.normalized_title,
        Role.category,
        func.sum(CityRoleMetrics.job_count).label('total_jobs')
    ).join(
        CityRoleMetrics,
        func.lower(CityRoleMetrics.role_normalized) == func.lower(Role.normalized_title)
    ).filter(
        or_(
            func.lower(Role.normalized_title).like(search_term),
            func.lower(Role.category).like(search_term)
        )
    ).group_by(
        Role.normalized_title,
        Role.category
    ).order_by(
        func.sum(CityRoleMetrics.job_count).desc()
    ).limit(limit)

    roles_data = roles_query.all()
    roles = [
        RoleSearchResult(
            slug=role.normalized_title.lower().replace(" ", "-"),
            name=role.normalized_title,
            category=role.category,
            total_jobs=int(role.total_jobs) if role.total_jobs else 0
        )
        for role in roles_data
    ]

    # Search categories (aggregate job counts by category)
    categories_query = db.query(
        CityRoleMetrics.category,
        func.sum(CityRoleMetrics.job_count).label('total_jobs')
    ).filter(
        func.lower(CityRoleMetrics.category).like(search_term)
    ).group_by(
        CityRoleMetrics.category
    ).order_by(
        func.sum(CityRoleMetrics.job_count).desc()
    ).limit(limit)

    categories_data = categories_query.all()
    categories = [
        CategorySearchResult(
            name=category,
            total_jobs=int(total_jobs) if total_jobs else 0
        )
        for category, total_jobs in categories_data
    ]

    response = SearchResponse(
        cities=cities,
        roles=roles,
        categories=categories,
        total_count=len(cities) + len(roles) + len(categories)
    )

    set_cache(cache_key, response.model_dump(), ttl=300)  # Cache for 5 minutes
    return response
