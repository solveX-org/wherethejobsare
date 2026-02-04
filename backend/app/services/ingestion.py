"""Job posting ingestion service"""
from datetime import datetime, date
from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session
from sqlalchemy import func
import logging

from app.models import JobPosting, City
from app.core.config import settings
from app.services.adzuna_client import AdzunaAPIClient

logger = logging.getLogger(__name__)


class JobIngestionService:
    """Service for ingesting job postings from external sources"""

    def __init__(self, db: Session):
        self.db = db
        self.adzuna_client: Optional[AdzunaAPIClient] = None

    async def initialize_adzuna(self) -> bool:
        """
        Initialize Adzuna API client
        Returns True if successfully initialized, False otherwise
        """
        if not settings.ADZUNA_APP_ID or not settings.ADZUNA_APP_KEY:
            logger.warning("Adzuna API credentials not configured")
            return False

        self.adzuna_client = AdzunaAPIClient(
            app_id=settings.ADZUNA_APP_ID,
            app_key=settings.ADZUNA_APP_KEY,
        )
        logger.info("Adzuna API client initialized")
        return True

    async def ingest_city(
        self,
        city: City,
        days_ago: Optional[int] = None,
        max_results: Optional[int] = None,
    ) -> int:
        """Ingest jobs for a single city."""
        if not self.adzuna_client:
            logger.error("Adzuna client not initialized")
            return 0

        days = days_ago if days_ago is not None else settings.ADZUNA_MAX_DAYS_OLD
        max_count = max_results if max_results is not None else settings.ADZUNA_MAX_RESULTS_PER_CITY

        logger.info(f"Fetching jobs for {city.name} ({city.slug})")

        try:
            jobs = await self.adzuna_client.fetch_all_jobs_for_city(
                city=city.slug,
                max_results=max_count,
                days_ago=days,
                city_name=city.name,
            )

            ingested = 0
            for adzuna_job in jobs:
                transformed_job = self.adzuna_client.transform_to_standard_format(
                    adzuna_job
                )

                if self._should_ingest(transformed_job):
                    self._save_job_posting(transformed_job, city.slug)
                    ingested += 1

            logger.info(f"Ingested {len(jobs)} jobs for {city.name}")
            return ingested

        except Exception as e:
            logger.error(f"Error ingesting jobs for {city.name}: {e}")
            return 0

    async def ingest_from_adzuna(
        self,
        city_slug: Optional[str] = None,
        days_ago: Optional[int] = None,
        max_results: Optional[int] = None,
    ) -> int:
        """
        Ingest jobs from Adzuna API

        Args:
            city_slug: Optional specific city to ingest. If None, ingests all cities.
            days_ago: Optional override for max days old.
            max_results: Optional override for max results per city.

        Returns:
            The number of jobs ingested
        """
        if not await self.initialize_adzuna():
            logger.error("Failed to initialize Adzuna client")
            return 0

        # Get list of cities to ingest
        if city_slug:
            cities = self.db.query(City).filter(City.slug == city_slug).all()
            if not cities:
                logger.error(f"City with slug '{city_slug}' not found in database")
                return 0
        else:
            cities = self.db.query(City).all()

        if not cities:
            logger.warning("No cities found in database. Please seed cities first.")
            return 0

        total_ingested = 0

        for city in cities:
            total_ingested += await self.ingest_city(
                city=city,
                days_ago=days_ago,
                max_results=max_results,
            )

        self.db.commit()
        logger.info(f"Total jobs ingested from Adzuna: {total_ingested}")
        return total_ingested

    async def ingest_from_source(self, source: str, api_key: Optional[str] = None) -> int:
        """
        Ingest jobs from a specific source

        Args:
            source: Source name (e.g., 'adzuna')
            api_key: Optional API key (not used for Adzuna, uses settings)

        Returns:
            The number of jobs ingested
        """
        if source.lower() == "adzuna":
            return await self.ingest_from_adzuna()
        else:
            logger.warning(f"Source '{source}' not implemented yet")
            return 0

    def _should_ingest(self, job_data: Dict[str, Any]) -> bool:
        """
        Check if job should be ingested (dedupe check)

        Args:
            job_data: Standardized job data dictionary

        Returns:
            True if job should be ingested, False if it already exists
        """
        job_id = job_data.get("id")
        source = job_data.get("source")

        if not job_id or not source:
            logger.debug(f"Job missing ID or source: {job_data.get('title', 'Unknown')}")
            return False

        # Check if already exists (source + job_id combination)
        exists = (
            self.db.query(JobPosting)
            .filter(JobPosting.job_id == job_id, JobPosting.source == source)
            .first()
        )

        if exists:
            logger.debug(f"Job already exists: {job_id} from {source}")

        return exists is None

    def _save_job_posting(self, job_data: Dict[str, Any], city_slug: str) -> None:
        """
        Save job posting to database

        Args:
            job_data: Standardized job data dictionary
            city_slug: City slug for the job location
        """
        # Use city from job_data if available, otherwise use city_slug
        city_name = job_data.get("city") or city_slug.capitalize()

        job_posting = JobPosting(
            job_id=job_data.get("id"),
            source=job_data.get("source", "adzuna"),
            title_raw=job_data.get("title", ""),
            description=job_data.get("description"),
            company=job_data.get("company"),
            # These will be filled by normalization step
            title_normalized=job_data.get("title", ""),  # Placeholder, will be normalized later
            category=job_data.get("category_raw", "Uncategorized"),  # Placeholder, will be normalized later
            city=city_name,
            region=job_data.get("region"),
            salary_min=job_data.get("salary_min"),
            salary_max=job_data.get("salary_max"),
            salary_currency=job_data.get("salary_currency", "GBP"),
            posted_date=self._parse_date(job_data.get("posted_date")),
        )

        self.db.add(job_posting)
        logger.debug(f"Saved job: {job_posting.title_raw} at {job_posting.company}")

    def _parse_date(self, date_str: Optional[str]) -> date:
        """
        Parse date string to date object

        Args:
            date_str: ISO format date string

        Returns:
            date object
        """
        if not date_str:
            return datetime.now().date()

        try:
            return datetime.fromisoformat(date_str).date()
        except (ValueError, AttributeError):
            logger.warning(f"Failed to parse date: {date_str}")
            return datetime.now().date()

    async def close(self):
        """Close API clients"""
        if self.adzuna_client:
            await self.adzuna_client.close()
            logger.info("Adzuna client closed")

    async def get_ingestion_stats(self) -> Dict[str, Any]:
        """
        Get statistics about ingested jobs

        Returns:
            Dictionary with ingestion statistics
        """
        total_jobs = self.db.query(func.count(JobPosting.id)).scalar()

        jobs_by_source = (
            self.db.query(JobPosting.source, func.count(JobPosting.id))
            .group_by(JobPosting.source)
            .all()
        )

        jobs_by_city = (
            self.db.query(JobPosting.city, func.count(JobPosting.id))
            .group_by(JobPosting.city)
            .order_by(func.count(JobPosting.id).desc())
            .all()
        )

        return {
            "total_jobs": total_jobs,
            "jobs_by_source": dict(jobs_by_source),
            "jobs_by_city": dict(jobs_by_city),
        }
