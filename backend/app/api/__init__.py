from fastapi import APIRouter
from app.api.v1 import cities, roles, compare, search

api_router = APIRouter()

api_router.include_router(cities.router, prefix="/cities", tags=["cities"])
api_router.include_router(roles.router, prefix="/roles", tags=["roles"])
api_router.include_router(compare.router, prefix="/compare", tags=["compare"])
api_router.include_router(search.router, prefix="/search", tags=["search"])
