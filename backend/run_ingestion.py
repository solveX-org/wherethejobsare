"""Script to run job ingestion from Adzuna API"""
import asyncio
import sys
import argparse
from pathlib import Path

# Add the app directory to the path
sys.path.insert(0, str(Path(__file__).parent))

from app.core.database import SessionLocal
from app.services.ingestion import JobIngestionService
from app.models import City
import logging

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)

logger = logging.getLogger(__name__)


async def run_ingestion(
    city_slug: str = None,
    days_ago: int | None = None,
    max_results: int | None = None,
):
    """
    Run job ingestion from Adzuna API

    Args:
        city_slug: Optional city slug to ingest jobs for. If None, ingests all cities.
    """
    logger.info("=" * 60)
    logger.info("Starting Adzuna Job Ingestion")
    logger.info("=" * 60)

    db = SessionLocal()

    try:
        # Check if cities exist in database
        cities_count = db.query(City).count()
        if cities_count == 0:
            logger.error("No cities found in database!")
            logger.error("Please run seed_database.py first to populate cities")
            return

        logger.info(f"Found {cities_count} cities in database")

        if city_slug:
            city = db.query(City).filter(City.slug == city_slug).first()
            if not city:
                logger.error(f"City '{city_slug}' not found in database")
                logger.info("Available cities:")
                for c in db.query(City).all():
                    logger.info(f"  - {c.slug} ({c.name})")
                return
            logger.info(f"Ingesting jobs for: {city.name}")

        # Initialize ingestion service
        ingestion_service = JobIngestionService(db)

        # Get stats before ingestion
        stats_before = await ingestion_service.get_ingestion_stats()
        logger.info(f"\nJobs in database before ingestion: {stats_before['total_jobs']}")

        # Run ingestion
        logger.info("\nStarting ingestion from Adzuna...")
        jobs_ingested = await ingestion_service.ingest_from_adzuna(
            city_slug=city_slug,
            days_ago=days_ago,
            max_results=max_results,
        )

        # Get stats after ingestion
        stats_after = await ingestion_service.get_ingestion_stats()

        logger.info("\n" + "=" * 60)
        logger.info("Ingestion completed!")
        logger.info("=" * 60)
        logger.info(f"Jobs ingested: {jobs_ingested}")
        logger.info(f"Total jobs in database: {stats_after['total_jobs']}")
        logger.info(f"\nJobs by source:")
        for source, count in stats_after["jobs_by_source"].items():
            logger.info(f"  - {source}: {count}")

        logger.info(f"\nJobs by city (top 10):")
        for city_name, count in list(stats_after["jobs_by_city"].items())[:10]:
            logger.info(f"  - {city_name}: {count}")

        # Clean up
        await ingestion_service.close()

    except Exception as e:
        logger.error(f"\nError during ingestion: {e}", exc_info=True)
        raise

    finally:
        db.close()


def main():
    """Main entry point"""
    parser = argparse.ArgumentParser(description="Run Adzuna job ingestion")
    parser.add_argument(
        "--city",
        type=str,
        help="City slug to ingest (e.g., 'london', 'manchester'). If not specified, ingests all cities.",
        default=None,
    )
    parser.add_argument(
        "--days-ago",
        type=int,
        help="Override max days old for Adzuna query.",
        default=None,
    )
    parser.add_argument(
        "--max-results",
        type=int,
        help="Override max results per city for Adzuna query.",
        default=None,
    )

    args = parser.parse_args()

    try:
        asyncio.run(run_ingestion(
            city_slug=args.city,
            days_ago=args.days_ago,
            max_results=args.max_results,
        ))
    except KeyboardInterrupt:
        logger.info("\n\nIngestion interrupted by user")
        sys.exit(1)
    except Exception as e:
        logger.error(f"\n\nIngestion failed: {e}")
        sys.exit(1)


if __name__ == "__main__":
    main()
