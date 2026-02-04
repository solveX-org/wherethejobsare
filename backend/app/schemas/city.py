from pydantic import BaseModel
from datetime import datetime, date
from typing import Dict, List, Optional
from app.schemas.common import TimeSeriesPoint


class CityListItem(BaseModel):
    slug: str
    name: str
    region: Optional[str] = None
    total_jobs: int
    top_category: Optional[str] = None
    median_salary: Optional[float] = None
    last_updated: Optional[datetime] = None

    class Config:
        from_attributes = True


class CityKPI(BaseModel):
    total_jobs: int
    top_category: Optional[str] = None
    top_category_share: Optional[float] = None
    fastest_growing_role: Optional[str] = None
    fastest_growing_role_growth: Optional[float] = None
    median_salary: Optional[float] = None


class CityDetailResponse(BaseModel):
    slug: str
    name: str
    region: Optional[str] = None
    kpis: CityKPI
    category_shares: Dict[str, float]
    timeseries: List[TimeSeriesPoint]
    last_updated: datetime
    data_period_start: Optional[date] = None
    data_period_end: Optional[date] = None
    insight: Optional[str] = None

    class Config:
        from_attributes = True


class CityResponse(BaseModel):
    cities: List[CityListItem]
    total_count: int
