from fastapi import APIRouter, Depends, HTTPException, Query
from datetime import datetime
from sqlalchemy.orm import Session
from typing import List, Optional
from app.core.database import get_db
from app.core.cache import get_cache, set_cache
from app.models import (
    City,
    CityMetrics,
    CityTimeSeries,
    CityHistogram,
    CityCategoryData,
    CityGeodata,
    CitySalaryDistribution,
)
from app.schemas.city import CityResponse, CityListItem, CityDetailResponse, CityKPI
from app.schemas.common import TimeSeriesPoint

router = APIRouter()


@router.get("", response_model=CityResponse)
def list_cities(
    limit: Optional[int] = Query(default=None, ge=1, le=5000),
    db: Session = Depends(get_db)
):
    """Get list of supported cities with headline stats"""
    cache_key = f"cities:list:{limit or 'all'}"
    cached = get_cache(cache_key)
    if cached:
        return cached

    # Query cities with their metrics (left join to show all cities)
    cities_query = (
        db.query(City, CityMetrics)
        .outerjoin(CityMetrics, City.slug == CityMetrics.city_slug)
        .order_by(City.display_order, City.name)
    )
    if limit:
        cities_query = cities_query.limit(limit)
    cities_data = cities_query.all()

    cities = []
    for city, metrics in cities_data:
        cities.append(CityListItem(
            slug=city.slug,
            name=city.name,
            region=city.region,
            total_jobs=metrics.total_jobs if metrics else 0,
            top_category=metrics.top_category if metrics else None,
            median_salary=metrics.median_salary if metrics else None,
            last_updated=metrics.last_updated if metrics else None
        ))

    total_count = db.query(City).count()
    response = CityResponse(cities=cities, total_count=total_count)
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

    # Get metrics (allow empty metrics to keep UI functional)
    metrics = db.query(CityMetrics).filter(CityMetrics.city_slug == city_slug).first()
    if not metrics:
        metrics = CityMetrics(
            city_slug=city.slug,
            total_jobs=0,
            top_category=None,
            top_category_share=None,
            fastest_growing_role=None,
            fastest_growing_role_growth=None,
            median_salary=None,
            category_shares={},
            last_updated=datetime.now(),
            data_period_start=None,
            data_period_end=None,
        )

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

    # Generate insight
    insight = None
    if metrics.fastest_growing_role and metrics.fastest_growing_role_growth and metrics.top_category:
        growth_pct = metrics.fastest_growing_role_growth * 100
        # Format large percentages as "k%" for readability
        if abs(growth_pct) > 999:
            growth_str = f"{growth_pct/1000:+.1f}k%"
        else:
            growth_str = f"{growth_pct:+.1f}%"

        if metrics.top_category_share:
            top_cat_pct = round(metrics.top_category_share * 100, 1)
            insight = f"The {city.name} job market shows strong demand for <span class='text-primary font-bold'>{metrics.top_category}</span> roles ({top_cat_pct}% of market), with <span class='text-primary font-bold'>{metrics.fastest_growing_role}</span> experiencing the fastest growth at <span class='text-primary font-bold'>{growth_str}</span> over 6 months."
        else:
            insight = f"The {city.name} job market is led by <span class='text-primary font-bold'>{metrics.top_category}</span>, with <span class='text-primary font-bold'>{metrics.fastest_growing_role}</span> showing impressive growth of <span class='text-primary font-bold'>{growth_str}</span> over the past 6 months."

    response = CityDetailResponse(
        slug=city.slug,
        name=city.name,
        region=city.region,
        kpis=kpis,
        category_shares=metrics.category_shares or {},
        timeseries=timeseries,
        last_updated=metrics.last_updated,
        data_period_start=metrics.data_period_start,
        data_period_end=metrics.data_period_end,
        insight=insight
    )

    set_cache(cache_key, response.model_dump())
    return response


@router.get("/{city_slug}/histogram")
def get_city_histogram(
    city_slug: str,
    months: int = Query(default=6, ge=3, le=24, description="Number of months (3-24)"),
    db: Session = Depends(get_db)
):
    """Get historical job volume data for a city from database"""
    cache_key = f"cities:histogram:{city_slug}:{months}"
    cached = get_cache(cache_key)
    if cached:
        return cached

    # Verify city exists
    city = db.query(City).filter(City.slug == city_slug).first()
    if not city:
        raise HTTPException(status_code=404, detail=f"City '{city_slug}' not found")

    # Get histogram data from database
    histogram = db.query(CityHistogram).filter(CityHistogram.city_slug == city_slug).first()
    if not histogram:
        raise HTTPException(status_code=404, detail=f"No histogram data available for '{city_slug}'")

    # Filter data by requested months
    from datetime import datetime, timedelta
    all_data = histogram.histogram_data.get("month", {})

    # Calculate cutoff date
    cutoff_date = datetime.now() - timedelta(days=months * 30)
    cutoff_str = cutoff_date.strftime('%Y-%m')

    # Filter to only include months within the requested range
    filtered_data = {
        month: count
        for month, count in all_data.items()
        if month >= cutoff_str
    }

    salary_month = {
        month: value
        for month, value in histogram.histogram_data.get("salary_month", {}).items()
        if month >= cutoff_str
    }
    data = {"month": filtered_data, "salary_month": salary_month}
    set_cache(cache_key, data, ttl=3600)  # Cache for 1 hour
    return data


@router.get("/{city_slug}/categories")
def get_city_categories(
    city_slug: str,
    db: Session = Depends(get_db)
):
    """Get category breakdown for a city from database"""
    cache_key = f"cities:categories:{city_slug}"
    cached = get_cache(cache_key)
    if cached:
        return cached

    # Verify city exists
    city = db.query(City).filter(City.slug == city_slug).first()
    if not city:
        raise HTTPException(status_code=404, detail=f"City '{city_slug}' not found")

    # Get category data from database
    category = db.query(CityCategoryData).filter(CityCategoryData.city_slug == city_slug).first()
    if not category:
        raise HTTPException(status_code=404, detail=f"No category data available for '{city_slug}'")

    data = category.category_data
    set_cache(cache_key, data, ttl=3600)  # Cache for 1 hour
    return data


@router.get("/{city_slug}/geodata")
def get_city_geodata(
    city_slug: str,
    db: Session = Depends(get_db)
):
    """Get geographic and salary data for a city from database"""
    cache_key = f"cities:geodata:{city_slug}"
    cached = get_cache(cache_key)
    if cached:
        return cached

    # Verify city exists
    city = db.query(City).filter(City.slug == city_slug).first()
    if not city:
        raise HTTPException(status_code=404, detail=f"City '{city_slug}' not found")

    # Get geodata from database
    geodata = db.query(CityGeodata).filter(CityGeodata.city_slug == city_slug).first()
    if not geodata:
        raise HTTPException(status_code=404, detail=f"No geodata available for '{city_slug}'")

    data = geodata.geodata
    set_cache(cache_key, data, ttl=3600)  # Cache for 1 hour
    return data


@router.get("/{city_slug}/salary-distribution")
def get_city_salary_distribution(
    city_slug: str,
    db: Session = Depends(get_db)
):
    """Get salary distribution for a city from database"""
    cache_key = f"cities:salary:{city_slug}"
    cached = get_cache(cache_key)
    if cached:
        return cached

    # Verify city exists
    city = db.query(City).filter(City.slug == city_slug).first()
    if not city:
        raise HTTPException(status_code=404, detail=f"City '{city_slug}' not found")

    # Get salary distribution from database
    salary_dist = db.query(CitySalaryDistribution).filter(
        CitySalaryDistribution.city_slug == city_slug
    ).first()
    if not salary_dist:
        raise HTTPException(status_code=404, detail=f"No salary data available for '{city_slug}'")

    data = salary_dist.salary_data
    set_cache(cache_key, data, ttl=3600)  # Cache for 1 hour
    return data
