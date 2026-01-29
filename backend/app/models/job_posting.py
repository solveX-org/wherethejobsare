from sqlalchemy import Column, String, Integer, Float, Date, DateTime, Index, Text
from sqlalchemy.sql import func
from app.core.database import Base


class JobPosting(Base):
    """Raw and normalized job posting data"""

    __tablename__ = "job_postings"

    id = Column(Integer, primary_key=True, index=True)

    # Source identifiers
    job_id = Column(String(255), nullable=False, index=True)
    source = Column(String(100), nullable=False, index=True)

    # Raw data
    title_raw = Column(String(500), nullable=False)
    description = Column(Text, nullable=True)
    company = Column(String(255), nullable=True)

    # Normalized data
    title_normalized = Column(String(255), nullable=False, index=True)
    category = Column(String(100), nullable=False, index=True)
    city = Column(String(100), nullable=False, index=True)
    region = Column(String(100), nullable=True)

    # Salary
    salary_min = Column(Float, nullable=True)
    salary_max = Column(Float, nullable=True)
    salary_currency = Column(String(3), default="GBP")

    # Dates
    posted_date = Column(Date, nullable=False, index=True)
    scraped_at = Column(DateTime(timezone=True), server_default=func.now())

    # Deduplication
    __table_args__ = (
        Index('ix_job_dedupe', 'source', 'job_id'),
        Index('ix_city_role_date', 'city', 'title_normalized', 'posted_date'),
    )
