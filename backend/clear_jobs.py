"""Script to clear job postings from the database"""
import sys
import argparse
from pathlib import Path

# Add the app directory to the path
sys.path.insert(0, str(Path(__file__).parent))

from app.core.database import SessionLocal
from app.models import JobPosting
from sqlalchemy import func
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


def clear_jobs(source: str = None, confirm: bool = False):
    """
    Clear job postings from the database

    Args:
        source: Optional source to filter (e.g., 'sample_data', 'adzuna'). If None, clears all.
        confirm: If True, skip confirmation prompt
    """
    db = SessionLocal()

    try:
        # Get stats before deletion
        if source:
            count = db.query(func.count(JobPosting.id)).filter(JobPosting.source == source).scalar()
            logger.info(f"Found {count} jobs from source '{source}'")
        else:
            count = db.query(func.count(JobPosting.id)).scalar()
            logger.info(f"Found {count} total jobs in database")

        if count == 0:
            logger.info("No jobs to delete")
            return

        # Confirm deletion
        if not confirm:
            if source:
                response = input(f"\nAre you sure you want to delete {count} jobs from '{source}'? (yes/no): ")
            else:
                response = input(f"\nAre you sure you want to delete ALL {count} jobs? (yes/no): ")

            if response.lower() not in ['yes', 'y']:
                logger.info("Deletion cancelled")
                return

        # Delete jobs
        if source:
            deleted = db.query(JobPosting).filter(JobPosting.source == source).delete()
        else:
            deleted = db.query(JobPosting).delete()

        db.commit()
        logger.info(f"Successfully deleted {deleted} jobs")

        # Show remaining count
        remaining = db.query(func.count(JobPosting.id)).scalar()
        logger.info(f"Remaining jobs in database: {remaining}")

    except Exception as e:
        logger.error(f"Error clearing jobs: {e}")
        db.rollback()
        raise
    finally:
        db.close()


def main():
    parser = argparse.ArgumentParser(description="Clear job postings from database")
    parser.add_argument(
        "--source",
        type=str,
        help="Source to filter (e.g., 'sample_data', 'adzuna'). If not specified, clears all jobs.",
        default=None,
    )
    parser.add_argument(
        "--yes",
        action="store_true",
        help="Skip confirmation prompt",
    )

    args = parser.parse_args()

    try:
        clear_jobs(source=args.source, confirm=args.yes)
    except Exception as e:
        logger.error(f"Failed to clear jobs: {e}")
        sys.exit(1)


if __name__ == "__main__":
    main()
