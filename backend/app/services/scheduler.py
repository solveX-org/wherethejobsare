"""Background job scheduler for data pipeline"""
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger
from sqlalchemy.orm import Session
from app.core.database import SessionLocal
from app.core.config import settings
from app.services.ingestion import JobIngestionService
from app.services.normalization import JobNormalizationService
from app.services.aggregation import MetricsAggregationService
import logging

logger = logging.getLogger(__name__)


class DataPipelineScheduler:
    """Scheduler for running the data pipeline"""

    def __init__(self):
        self.scheduler = AsyncIOScheduler()

    def start(self):
        """Start the scheduler"""
        # Parse cron schedule from settings
        cron_parts = settings.DATA_REFRESH_SCHEDULE.split()

        # Add job with cron trigger
        self.scheduler.add_job(
            self.run_pipeline,
            trigger=CronTrigger(
                minute=cron_parts[0],
                hour=cron_parts[1],
                day=cron_parts[2],
                month=cron_parts[3],
                day_of_week=cron_parts[4],
            ),
            id="data_pipeline",
            name="Run data ingestion and metrics computation",
            replace_existing=True,
        )

        self.scheduler.start()
        logger.info(f"Scheduler started. Pipeline will run on schedule: {settings.DATA_REFRESH_SCHEDULE}")

    def stop(self):
        """Stop the scheduler"""
        self.scheduler.shutdown()
        logger.info("Scheduler stopped")

    async def run_pipeline(self):
        """Run the complete data pipeline"""
        logger.info("Starting data pipeline execution")
        db = SessionLocal()

        try:
            # Step 1: Ingestion
            logger.info("Step 1: Ingesting job postings")
            ingestion_service = JobIngestionService(db)

            # TODO: Add actual job sources and API keys
            # ingested = await ingestion_service.ingest_from_source("provider_name", "api_key")
            # logger.info(f"Ingested {ingested} jobs")

            await ingestion_service.close()

            # Step 2: Normalization
            logger.info("Step 2: Normalizing job postings")
            normalization_service = JobNormalizationService(db)
            normalized = normalization_service.normalize_all_pending(
                batch_size=settings.BATCH_SIZE
            )
            logger.info(f"Normalized {normalized} jobs")

            # Step 3: Aggregation
            logger.info("Step 3: Computing metrics and relevance scores")
            aggregation_service = MetricsAggregationService(db)
            results = aggregation_service.compute_all_metrics()
            logger.info(f"Computed metrics for {results['city_metrics']} cities")

            # Step 4: Fetch and store Adzuna data
            logger.info("Step 4: Fetching and storing Adzuna data")
            adzuna_results = await aggregation_service.fetch_all_adzuna_data(months=24)
            logger.info(
                f"Adzuna data: {adzuna_results['success']} successful, "
                f"{adzuna_results['failed']} failed"
            )

            logger.info("Data pipeline execution completed successfully")

        except Exception as e:
            logger.error(f"Error in data pipeline: {str(e)}", exc_info=True)
            db.rollback()
        finally:
            db.close()

    async def run_now(self):
        """Manually trigger pipeline execution (for testing)"""
        await self.run_pipeline()


# Global scheduler instance
pipeline_scheduler = DataPipelineScheduler()
