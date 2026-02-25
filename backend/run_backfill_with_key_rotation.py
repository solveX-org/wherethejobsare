#!/usr/bin/env python
"""Rotating backfill with API key rotation for multiple daily runs."""
import asyncio
import json
import os
from pathlib import Path
import argparse
import logging
import environ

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

# Load API keys from .env file
env = environ.Env()
environ.Env.read_env(Path(__file__).parent / ".env")

# Load multiple API key pairs from environment variables
# Format in .env:
# ADZUNA_APP_ID_1=xxx
# ADZUNA_APP_KEY_1=yyy
# ADZUNA_APP_ID_2=xxx
# ADZUNA_APP_KEY_2=yyy
# etc.
API_KEYS = []
key_index = 1
while True:
    app_id = env.str(f"ADZUNA_APP_ID_{key_index}", default=None)
    app_key = env.str(f"ADZUNA_APP_KEY_{key_index}", default=None)

    if not app_id or not app_key:
        break

    API_KEYS.append({"app_id": app_id, "app_key": app_key})
    key_index += 1

# Fallback to default single key if no rotation keys found
if not API_KEYS:
    default_id = env.str("ADZUNA_APP_ID", default=None)
    default_key = env.str("ADZUNA_APP_KEY", default=None)
    if default_id and default_key:
        API_KEYS = [{"app_id": default_id, "app_key": default_key}]
    else:
        logger.error("No API keys found in .env file")
        exit(1)

logger.info(f"Loaded {len(API_KEYS)} API key(s) from .env")


def load_state() -> dict:
    if STATE_FILE.exists():
        try:
            return json.loads(STATE_FILE.read_text())
        except Exception:
            return {}
    return {}


def save_state(state: dict) -> None:
    STATE_FILE.write_text(json.dumps(state, indent=2))


def get_next_api_key(state: dict) -> dict:
    """Rotate through API keys on each run."""
    key_index = state.get("api_key_index", 0)
    next_index = (key_index + 1) % len(API_KEYS)
    state["api_key_index"] = next_index

    selected_key = API_KEYS[key_index]
    logger.info(f"Using API key {key_index + 1}/{len(API_KEYS)}: {selected_key['app_id'][:8]}...")
    return selected_key


async def main():
    parser = argparse.ArgumentParser(description="Run daily refresh + 1-city backfill with key rotation")
    parser.add_argument("--refresh-days", type=int, default=3, help="Days old for daily refresh")
    parser.add_argument("--refresh-max", type=int, default=50, help="Max results per city for daily refresh")
    parser.add_argument("--backfill-days", type=int, default=730, help="Days old for backfill")
    parser.add_argument("--backfill-max", type=int, default=2000, help="Max results for backfill city")
    parser.add_argument("--backfill-count", type=int, default=1, help="How many cities to backfill per run")
    args = parser.parse_args()

    # Load state and get next API key
    state = load_state()
    api_key = get_next_api_key(state)

    # Temporarily override environment variables for this run
    original_app_id = os.environ.get("ADZUNA_APP_ID")
    original_app_key = os.environ.get("ADZUNA_APP_KEY")

    os.environ["ADZUNA_APP_ID"] = api_key["app_id"]
    os.environ["ADZUNA_APP_KEY"] = api_key["app_key"]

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

        logger.info(f"Starting daily refresh for {len(cities)} cities")
        refresh_total = 0
        for city in cities:
            refresh_total += await ingestion_service.ingest_city(
                city,
                days_ago=args.refresh_days,
                max_results=args.refresh_max,
            )
        db.commit()
        logger.info(f"Daily refresh ingested {refresh_total} jobs")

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
        state["next_index"] = next_index
        save_state(state)

        logger.info(f"Backfill cities: {', '.join(backfill_cities)}")
        logger.info(f"Backfill ingested {backfill_total} jobs")
        logger.info(f"Total ingested: {refresh_total + backfill_total} jobs")

        # Step 2: Normalization
        logger.info("Step 2: Normalizing job postings...")
        normalization_service = JobNormalizationService(db)
        normalized = normalization_service.normalize_all_pending(batch_size=settings.BATCH_SIZE)
        logger.info(f"Normalized {normalized} jobs")

        # Step 3: Aggregation (compute metrics)
        logger.info("Step 3: Computing city metrics...")
        aggregation_service = MetricsAggregationService(db)
        metrics_results = aggregation_service.compute_all_metrics()
        logger.info(f"Computed metrics for {metrics_results.get('city_metrics', 0)} cities")

        # Step 4: Fetch Adzuna historical data
        logger.info("Step 4: Fetching Adzuna historical data...")
        adzuna_results = await aggregation_service.fetch_all_adzuna_data(months=24)
        logger.info(f"Adzuna data: {adzuna_results.get('success', 0)} successful, "
                   f"{adzuna_results.get('failed', 0)} failed")

        # Clear Redis cache so new data appears immediately
        logger.info("Clearing Redis cache...")
        cleared = clear_cache_pattern("*")
        if cleared > 0:
            logger.info(f"Cleared {cleared} cache keys")

        logger.info("✅ Full pipeline completed successfully!")

    finally:
        await ingestion_service.close()
        db.close()

        # Restore original environment variables
        if original_app_id:
            os.environ["ADZUNA_APP_ID"] = original_app_id
        if original_app_key:
            os.environ["ADZUNA_APP_KEY"] = original_app_key


if __name__ == "__main__":
    asyncio.run(main())
