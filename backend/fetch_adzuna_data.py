#!/usr/bin/env python
"""
Manual script to compute and store analytical data for all cities

This script computes histogram, category breakdown, and salary distribution
from job postings in the database and stores pre-computed results for faster page loads.

Run this script after:
1. Running the initial job ingestion
2. Running database migrations

Usage:
    python fetch_adzuna_data.py [--months 24]
"""
import asyncio
import argparse
from app.core.database import SessionLocal
from app.services.aggregation import MetricsAggregationService
from app.core.config import settings
import logging

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


async def main(months: int = 24):
    """Compute and store analytical data for all cities"""

    logger.info(f"Starting analytical data computation for {months} months of data")

    db = SessionLocal()
    try:
        aggregation_service = MetricsAggregationService(db)
        results = await aggregation_service.fetch_all_adzuna_data(months=months)
        metrics_results = aggregation_service.compute_all_metrics()

        logger.info("=" * 60)
        logger.info("Analytical Data Computation Complete!")
        logger.info(f"✓ Successful: {results['success']} cities")
        logger.info(f"✗ Failed: {results['failed']} cities")
        logger.info(f"City metrics updated: {metrics_results['city_metrics']}")
        logger.info("=" * 60)

        if results['failed'] > 0:
            logger.warning("Some cities failed to compute data. Check logs above for details.")

    except Exception as e:
        logger.error(f"Error computing analytical data: {e}", exc_info=True)
    finally:
        db.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description="Compute and store analytical data for all cities"
    )
    parser.add_argument(
        '--months',
        type=int,
        default=24,
        help='Number of months of histogram data to compute (default: 24)'
    )

    args = parser.parse_args()

    asyncio.run(main(months=args.months))
