from pydantic import BaseModel
from typing import List, Optional


class RelevanceBreakdown(BaseModel):
    volume_score: Optional[float] = None
    share_score: Optional[float] = None
    growth_score: Optional[float] = None
    salary_score: Optional[float] = None


class TopRoleResponse(BaseModel):
    rank: int
    role: str
    category: str
    relevance_score: float
    job_count: int
    job_share: float
    trend_6m: Optional[float] = None
    salary_median: Optional[float] = None
    breakdown: RelevanceBreakdown

    class Config:
        from_attributes = True


class RoleResponse(BaseModel):
    normalized_title: str
    category: str
    synonyms: Optional[str] = None

    class Config:
        from_attributes = True


class RolesListResponse(BaseModel):
    roles: List[RoleResponse]
    total_count: int


class RoleMetricItem(BaseModel):
    role: str
    category: str
    total_jobs: int


class CategoryMetricItem(BaseModel):
    category: str
    total_jobs: int


class RoleMetricsResponse(BaseModel):
    roles: List[RoleMetricItem]
    categories: List[CategoryMetricItem]
    total_count: int


class CityRolesResponse(BaseModel):
    city_slug: str
    roles: List[TopRoleResponse]
    total_count: int


class RoleCityData(BaseModel):
    city_slug: str
    city_name: str
    job_count: int
    job_share: float
    relevance_score: float
    salary_median: Optional[float] = None
    trend_6m: Optional[float] = None


class RoleDetailResponse(BaseModel):
    role: str
    category: str
    total_jobs: int
    avg_salary: Optional[float] = None
    overall_trend_6m: Optional[float] = None
    cities: List[RoleCityData]
