from pydantic import BaseModel
from typing import List
from app.schemas.role import TopRoleResponse


class CitySummary(BaseModel):
    slug: str
    name: str
    total_jobs: int
    top_roles: List[TopRoleResponse]


class CompareResponse(BaseModel):
    city_a: CitySummary
    city_b: CitySummary
    insight: str  # Auto-generated comparison insight
