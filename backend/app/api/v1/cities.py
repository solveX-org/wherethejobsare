from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from app.core.database import get_db
from app.core.cache import get_cache, set_cache
from app.models import City, CityMetrics, CityTimeSeries
from app.schemas.city import CityResponse, CityListItem, CityDetailResponse, CityKPI
from app.schemas.common import TimeSeriesPoint

router = APIRouter()


@router.get("", response_model=CityResponse)
def list_cities(
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db)
):
    """Get list of supported cities with headline stats"""
    cache_key = f"cities:list:{limit}"
    cached = get_cache(cache_key)
    if cached:
        return cached

    # Query cities with their metrics
    cities_data = (
        db.query(City, CityMetrics)
        .join(CityMetrics, City.slug == CityMetrics.city_slug)
        .order_by(City.display_order, City.name)
        .limit(limit)
        .all()
    )

    cities = []
    for city, metrics in cities_data:
        cities.append(CityListItem(
            slug=city.slug,
            name=city.name,
            region=city.region,
            total_jobs=metrics.total_jobs,
            top_category=metrics.top_category,
            median_salary=metrics.median_salary,
            last_updated=metrics.last_updated
        ))

    response = CityResponse(cities=cities, total_count=len(cities))
    set_cache(cache_key, response.model_dump())
    return response


@router.get("/{city_slug}", response_model=CityDetailResponse)
def get_city_detail(
    city_slug: str,
    timeframe: str = Query(default="6m", regex="^(6m|12m)$"),
    db: Session = Depends(get_db)
):
    """Get detailed city information including KPIs, charts, and trends"""
    cache_key = f"cities:detail:{city_slug}:{timeframe}"
    cached = get_cache(cache_key)
    if cached:
        return cached

    # Get city
    city = db.query(City).filter(City.slug == city_slug).first()
    if not city:
        raise HTTPException(status_code=404, detail=f"City '{city_slug}' not found")

    # Get metrics
    metrics = db.query(CityMetrics).filter(CityMetrics.city_slug == city_slug).first()
    if not metrics:
        raise HTTPException(status_code=404, detail=f"No data available for city '{city_slug}'")

    # Get timeseries
    timeseries_query = (
        db.query(CityTimeSeries)
        .filter(CityTimeSeries.city_slug == city_slug)
        .order_by(CityTimeSeries.week_start.desc())
    )

    if timeframe == "6m":
        timeseries_query = timeseries_query.limit(26)  # ~6 months of weeks
    else:
        timeseries_query = timeseries_query.limit(52)  # ~12 months

    timeseries_data = timeseries_query.all()
    timeseries = [
        TimeSeriesPoint(
            date=ts.week_start,
            value=ts.total_jobs,
            category_breakdown=ts.category_breakdown
        )
        for ts in reversed(timeseries_data)
    ]

    # Build response
    kpis = CityKPI(
        total_jobs=metrics.total_jobs,
        top_category=metrics.top_category,
        top_category_share=metrics.top_category_share,
        fastest_growing_role=metrics.fastest_growing_role,
        fastest_growing_role_growth=metrics.fastest_growing_role_growth,
        median_salary=metrics.median_salary
    )

    response = CityDetailResponse(
        slug=city.slug,
        name=city.name,
        region=city.region,
        kpis=kpis,
        category_shares=metrics.category_shares or {},
        timeseries=timeseries,
        last_updated=metrics.last_updated,
        data_period_start=metrics.data_period_start,
        data_period_end=metrics.data_period_end
    )

    set_cache(cache_key, response.model_dump())
    return response
