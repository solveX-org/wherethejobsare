#!/usr/bin/env python
"""Daily refresh + rotating backfill within Adzuna quota."""
import asyncio
import json
from pathlib import Path
import argparse
import logging

from app.core.database import SessionLocal
from app.models import City
from app.services.ingestion import JobIngestionService
from app.services.normalization import JobNormalizationService
from app.services.aggregation import MetricsAggregationService
from app.core.cache import clear_cache_pattern
from app.core.config import settings

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger(__name__)

STATE_FILE = Path(__file__).parent / "backfill_state.json"


def load_state() -> dict:
    if STATE_FILE.exists():
        try:
            return json.loads(STATE_FILE.read_text())
        except Exception:
            return {}
    return {}


def save_state(state: dict) -> None:
    STATE_FILE.write_text(json.dumps(state, indent=2))


async def main():
    parser = argparse.ArgumentParser(description="Run daily refresh + 1-city backfill")
    parser.add_argument("--refresh-days", type=int, default=3, help="Days old for daily refresh")
    parser.add_argument("--refresh-max", type=int, default=50, help="Max results per city for daily refresh")
    parser.add_argument("--backfill-days", type=int, default=730, help="Days old for backfill")
    parser.add_argument("--backfill-max", type=int, default=2000, help="Max results for backfill city")
    parser.add_argument("--backfill-count", type=int, default=1, help="How many cities to backfill per run")
    args = parser.parse_args()

    db = SessionLocal()
    ingestion_service = JobIngestionService(db)

    try:
        if not await ingestion_service.initialize_adzuna():
            logger.error("Adzuna client not initialized")
            return

        cities = db.query(City).order_by(City.display_order, City.name).all()
        if not cities:
            logger.error("No cities found in database")
            return

        logger.info("Starting daily refresh for %s cities", len(cities))
        refresh_total = 0
        for city in cities:
            refresh_total += await ingestion_service.ingest_city(
                city,
                days_ago=args.refresh_days,
                max_results=args.refresh_max,
            )
        db.commit()
        logger.info("Daily refresh ingested %s jobs", refresh_total)

        state = load_state()
        start_index = state.get("next_index", 0)
        backfill_total = 0
        backfill_cities = []
        for i in range(args.backfill_count):
            idx = (start_index + i) % len(cities)
            city = cities[idx]
            backfill_cities.append(city.slug)
            backfill_total += await ingestion_service.ingest_city(
                city,
                days_ago=args.backfill_days,
                max_results=args.backfill_max,
            )

        db.commit()
        next_index = (start_index + args.backfill_count) % len(cities)
        save_state({"next_index": next_index})
        logger.info("Backfill cities: %s", ", ".join(backfill_cities))
        logger.info("Backfill ingested %s jobs", backfill_total)
        logger.info("Total ingested: %s jobs", refresh_total + backfill_total)

        # Step 2: Normalization
        logger.info("Step 2: Normalizing job postings...")
        normalization_service = JobNormalizationService(db)
        normalized = normalization_service.normalize_all_pending(batch_size=settings.BATCH_SIZE)
        logger.info("Normalized %s jobs", normalized)

        # Step 3: Aggregation (compute metrics)
        logger.info("Step 3: Computing city metrics...")
        aggregation_service = MetricsAggregationService(db)
        metrics_results = aggregation_service.compute_all_metrics()
        logger.info("Computed metrics for %s cities", metrics_results.get('city_metrics', 0))

        # Step 4: Fetch Adzuna historical data
        logger.info("Step 4: Fetching Adzuna historical data...")
        adzuna_results = await aggregation_service.fetch_all_adzuna_data(months=24)
        logger.info("Adzuna data: %s successful, %s failed",
                   adzuna_results.get('success', 0),
                   adzuna_results.get('failed', 0))

        # Clear Redis cache so new data appears immediately
        logger.info("Clearing Redis cache...")
        cleared = clear_cache_pattern("*")
        if cleared > 0:
            logger.info("Cleared %s cache keys", cleared)

        logger.info("✅ Full pipeline completed successfully!")

    finally:
        await ingestion_service.close()
        db.close()


if __name__ == "__main__":
    asyncio.run(main())
