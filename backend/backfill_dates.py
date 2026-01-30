#!/usr/bin/env python
"""
Backfill job posting dates to create historical data for testing

This script randomly distributes existing job posting dates over the past N months
to create a realistic histogram with historical trends.

Usage:
    python backfill_dates.py [--months 12]
"""
import argparse
import random
from datetime import datetime, timedelta
from app.core.database import SessionLocal
from app.models import JobPosting
from sqlalchemy import func
import logging

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


def backfill_posting_dates(months: int = 12):
    """
    Randomly distribute job posting dates over the past N months

    Args:
        months: Number of months to spread the data over
    """
    db = SessionLocal()

    try:
        # Get all jobs
        jobs = db.query(JobPosting).all()
        total_jobs = len(jobs)

        if total_jobs == 0:
            logger.warning("No jobs found in database")
            return

        logger.info(f"Found {total_jobs} jobs to backfill")

        # Calculate date range
        end_date = datetime.now().date()
        start_date = end_date - timedelta(days=months * 30)

        logger.info(f"Spreading dates from {start_date} to {end_date}")

        # Create a weighted distribution (more recent jobs have higher weight)
        # This simulates realistic job market growth
        date_weights = []
        current_date = start_date
        while current_date <= end_date:
            # Linear growth: recent months have more jobs
            days_from_start = (current_date - start_date).days
            total_days = (end_date - start_date).days
            weight = 0.5 + (days_from_start / total_days) * 1.5  # 0.5x to 2x baseline
            date_weights.append((current_date, weight))
            current_date += timedelta(days=1)

        # Normalize weights
        total_weight = sum(w for _, w in date_weights)
        date_probs = [(d, w / total_weight) for d, w in date_weights]

        # Randomly assign dates to jobs
        dates = [d for d, _ in date_probs]
        weights = [p for _, p in date_probs]

        updated = 0
        for job in jobs:
            # Randomly pick a date with weighted probability
            new_date = random.choices(dates, weights=weights, k=1)[0]
            job.posted_date = new_date
            updated += 1

            if updated % 1000 == 0:
                logger.info(f"Updated {updated}/{total_jobs} jobs...")

        db.commit()
        logger.info(f"✓ Successfully backfilled {updated} job posting dates")

        # Show distribution by month
        monthly_counts = (
            db.query(
                func.strftime('%Y-%m', JobPosting.posted_date).label('month'),
                func.count(JobPosting.id).label('count')
            )
            .group_by('month')
            .order_by('month')
            .all()
        )

        logger.info("\nMonthly distribution:")
        for month, count in monthly_counts:
            logger.info(f"  {month}: {count} jobs")

    except Exception as e:
        logger.error(f"Error backfilling dates: {e}", exc_info=True)
        db.rollback()
    finally:
        db.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description="Backfill job posting dates to create historical data"
    )
    parser.add_argument(
        '--months',
        type=int,
        default=12,
        help='Number of months to spread data over (default: 12)'
    )

    args = parser.parse_args()

    backfill_posting_dates(months=args.months)
