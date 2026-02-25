from pydantic_settings import BaseSettings
from typing import Optional


class Settings(BaseSettings):
    # Database
    DATABASE_TYPE: str = "postgresql"  # "postgresql" or "sqlite"
    DATABASE_URL: str = "sqlite:///./cityjob.db"  # Default to SQLite
    DATABASE_POOL_SIZE: int = 10
    DATABASE_MAX_OVERFLOW: int = 20

    # Redis (optional - only for caching)
    REDIS_ENABLED: bool = False
    REDIS_URL: str = "redis://localhost:6379/0"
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
        extra = "allow"  # Allow extra fields like ADZUNA_APP_ID_1, etc.


settings = Settings()
