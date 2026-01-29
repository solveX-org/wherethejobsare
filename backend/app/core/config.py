from pydantic_settings import BaseSettings
from typing import Optional


class Settings(BaseSettings):
    # Database
    DATABASE_URL: str
    DATABASE_POOL_SIZE: int = 10
    DATABASE_MAX_OVERFLOW: int = 20

    # Redis
    REDIS_URL: str
    CACHE_TTL: int = 3600

    # API
    API_V1_PREFIX: str = "/v1"
    PROJECT_NAME: str = "CityJob Index API"
    VERSION: str = "1.0.0"
    DEBUG: bool = False

    # CORS
    BACKEND_CORS_ORIGINS: list[str] = ["http://localhost:3000"]

    # Data Pipeline
    DATA_REFRESH_SCHEDULE: str = "0 2 * * *"
    BATCH_SIZE: int = 1000

    # Adzuna API
    ADZUNA_APP_ID: Optional[str] = None
    ADZUNA_APP_KEY: Optional[str] = None
    ADZUNA_MAX_RESULTS_PER_CITY: int = 500
    ADZUNA_MAX_DAYS_OLD: int = 7

    class Config:
        env_file = ".env"
        case_sensitive = True


settings = Settings()
