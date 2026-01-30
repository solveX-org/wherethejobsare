from sqlalchemy import Column, String, Integer, Float, Date, DateTime, Index, JSON
from sqlalchemy.sql import func
from app.core.database import Base


class CityMetrics(Base):
    """Pre-computed city-level metrics"""

    __tablename__ = "city_metrics"

    id = Column(Integer, primary_key=True, index=True)
    city_slug = Column(String(100), nullable=False, index=True)

    # KPIs
    total_jobs = Column(Integer, nullable=False)
    top_category = Column(String(100), nullable=True)
    top_category_share = Column(Float, nullable=True)
    fastest_growing_role = Column(String(255), nullable=True)
    fastest_growing_role_growth = Column(Float, nullable=True)
    median_salary = Column(Float, nullable=True)

    # Category distribution (JSON: {category: count})
    category_shares = Column(JSON, nullable=True)

    # Metadata
    last_updated = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    data_period_start = Column(Date, nullable=True)
    data_period_end = Column(Date, nullable=True)


class CityRoleMetrics(Base):
    """Pre-computed city-role metrics"""

    __tablename__ = "city_role_metrics"

    id = Column(Integer, primary_key=True, index=True)
    city_slug = Column(String(100), nullable=False, index=True)
    role_normalized = Column(String(255), nullable=False, index=True)
    category = Column(String(100), nullable=False)

    # Core metrics
    job_count = Column(Integer, nullable=False)
    job_share = Column(Float, nullable=False)  # Percentage of city jobs

    # Trend (6-month)
    trend_6m = Column(Float, nullable=True)  # Growth percentage

    # Salary
    salary_median = Column(Float, nullable=True)
    salary_min_avg = Column(Float, nullable=True)
    salary_max_avg = Column(Float, nullable=True)

    # Relevance score components
    volume_score = Column(Float, nullable=True)  # 0-1
    share_score = Column(Float, nullable=True)   # 0-1
    growth_score = Column(Float, nullable=True)  # 0-1
    salary_score = Column(Float, nullable=True)  # 0-1

    # Final relevance score (0-100)
    relevance_score = Column(Float, nullable=False, index=True)
    rank = Column(Integer, nullable=False)  # Rank within city

    # Metadata
    last_updated = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    __table_args__ = (
        Index('ix_city_role', 'city_slug', 'role_normalized'),
        Index('ix_city_relevance', 'city_slug', 'relevance_score'),
    )


class CityTimeSeries(Base):
    """Weekly time series data per city"""

    __tablename__ = "city_timeseries"

    id = Column(Integer, primary_key=True, index=True)
    city_slug = Column(String(100), nullable=False, index=True)
    week_start = Column(Date, nullable=False, index=True)

    total_jobs = Column(Integer, nullable=False)

    # Category breakdown (JSON: {category: count})
    category_breakdown = Column(JSON, nullable=True)

    __table_args__ = (
        Index('ix_city_week', 'city_slug', 'week_start'),
    )


class CityHistogram(Base):
    """Historical job volume data from Adzuna API"""

    __tablename__ = "city_histogram"

    id = Column(Integer, primary_key=True, index=True)
    city_slug = Column(String(100), nullable=False, unique=True, index=True)

    # Histogram data from Adzuna (JSON: {"month": {date: count}})
    histogram_data = Column(JSON, nullable=False)

    # Number of months of data stored
    months = Column(Integer, nullable=False, default=24)

    # Metadata
    last_updated = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class CityCategoryData(Base):
    """Category breakdown data from Adzuna API"""

    __tablename__ = "city_category_data"

    id = Column(Integer, primary_key=True, index=True)
    city_slug = Column(String(100), nullable=False, unique=True, index=True)

    # Category data from Adzuna (JSON structure varies)
    category_data = Column(JSON, nullable=False)

    # Metadata
    last_updated = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class CityGeodata(Base):
    """Geographic and salary data from Adzuna API"""

    __tablename__ = "city_geodata"

    id = Column(Integer, primary_key=True, index=True)
    city_slug = Column(String(100), nullable=False, unique=True, index=True)

    # Geodata from Adzuna (JSON structure with locations and salary info)
    geodata = Column(JSON, nullable=False)

    # Metadata
    last_updated = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class CitySalaryDistribution(Base):
    """Salary distribution histogram from Adzuna API"""

    __tablename__ = "city_salary_distribution"

    id = Column(Integer, primary_key=True, index=True)
    city_slug = Column(String(100), nullable=False, unique=True, index=True)

    # Salary histogram from Adzuna (JSON structure with salary ranges)
    salary_data = Column(JSON, nullable=False)

    # Metadata
    last_updated = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
