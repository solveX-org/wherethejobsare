#!/usr/bin/env python
"""Helper script to clear Redis cache - call this after ingestion."""
from app.core.cache import clear_cache_pattern
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def clear_all_api_cache():
    """Clear all API endpoint caches."""
    patterns = [
        "cities:*",
        "jobs:*",
        "city:*",
        "*"  # Clear everything if patterns above don't match
    ]

    total_cleared = 0
    for pattern in patterns:
        cleared = clear_cache_pattern(pattern)
        if cleared > 0:
            logger.info(f"Cleared {cleared} cache keys matching '{pattern}'")
            total_cleared += cleared

    if total_cleared > 0:
        logger.info(f"Total cache keys cleared: {total_cleared}")
    else:
        logger.info("No cache keys found or Redis not enabled")

if __name__ == "__main__":
    clear_all_api_cache()
