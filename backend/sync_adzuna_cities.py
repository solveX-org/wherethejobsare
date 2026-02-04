#!/usr/bin/env python
"""Sync Adzuna-supported locations into the cities table."""
import argparse
import asyncio
import re
import logging
from typing import Any, Dict, List, Optional, Set, Tuple

from app.core.config import settings
from app.core.database import SessionLocal
from app.models import City
from app.services.adzuna_client import AdzunaAPIClient

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
logging.getLogger("httpx").setLevel(logging.WARNING)


def slugify(value: str) -> str:
    value = value.lower().strip()
    value = value.replace("&", "and")
    value = re.sub(r"[^a-z0-9\s-]", "", value)
    value = re.sub(r"[\s_]+", "-", value)
    value = re.sub(r"-+", "-", value)
    return value.strip("-")


def unique_slug(base: str, existing: Set[str]) -> str:
    slug = base
    counter = 2
    while slug in existing:
        slug = f"{base}-{counter}"
        counter += 1
    return slug


def extract_location_fields(location_data: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    location = location_data.get("location", {})
    area = location.get("area", [])
    if not area:
        return None

    display_name = location.get("display_name") or area[-1]
    count = location_data.get("count", 0)

    return {
        "area": area,
        "display_name": display_name,
        "count": count,
    }


async def collect_locations(
    client: AdzunaAPIClient,
    min_depth: int,
    max_depth: int,
    min_count: int,
    max_requests: int,
    seed_paths: Optional[List[Tuple[str, ...]]] = None,
) -> List[Dict[str, Any]]:
    queue: List[Tuple[str, ...]] = seed_paths or [tuple()]
    visited: Set[Tuple[str, ...]] = set()
    results: List[Dict[str, Any]] = []
    seen_locations: Set[Tuple[str, ...]] = set()
    requests_made = 0

    while queue:
        location_path = queue.pop(0)
        if location_path in visited:
            continue

        visited.add(location_path)
        if max_requests and requests_made >= max_requests:
            break

        data = await client.get_geodata_by_path(list(location_path))
        requests_made += 1
        locations = data.get("locations", []) if isinstance(data, dict) else []

        if not locations:
            continue

        for location_data in locations:
            parsed = extract_location_fields(location_data)
            if not parsed:
                continue

            area = parsed["area"]
            if not area or area[0].lower() != "uk":
                continue

            depth = len(area)
            if parsed["count"] < min_count:
                continue

            area_key = tuple(area)
            if area_key in seen_locations:
                continue
            seen_locations.add(area_key)
            results.append(parsed)

            if depth < max_depth:
                child_path = tuple(area[1:])
                if child_path not in visited:
                    queue.append(child_path)

    filtered = [
        item for item in results
        if len(item["area"]) >= min_depth and len(item["area"]) <= max_depth
    ]
    return filtered


async def main() -> int:
    parser = argparse.ArgumentParser(description="Sync Adzuna locations into cities table")
    parser.add_argument("--min-depth", type=int, default=2, help="Minimum depth to include (default: 2)")
    parser.add_argument("--max-depth", type=int, default=4, help="Maximum depth to include (default: 4)")
    parser.add_argument("--min-count", type=int, default=1, help="Minimum job count to include (default: 1)")
    parser.add_argument("--max-requests", type=int, default=0, help="Max API requests (0 = no limit)")
    parser.add_argument("--display-order", type=int, default=1000, help="Display order for new cities")
    parser.add_argument(
        "--seed-regions",
        type=str,
        default="England,Scotland,Wales,Northern Ireland",
        help="Comma-separated UK regions to start from (skips top-level UK call)",
    )
    args = parser.parse_args()

    if not settings.ADZUNA_APP_ID or not settings.ADZUNA_APP_KEY:
        print("Error: ADZUNA_APP_ID and ADZUNA_APP_KEY must be set in backend/.env")
        return 1

    db = SessionLocal()
    client = AdzunaAPIClient(app_id=settings.ADZUNA_APP_ID, app_key=settings.ADZUNA_APP_KEY)

    try:
        seed_regions = [r.strip() for r in args.seed_regions.split(",") if r.strip()]
        seed_paths = [(region,) for region in seed_regions] if seed_regions else None

        locations = await collect_locations(
            client,
            min_depth=args.min_depth,
            max_depth=args.max_depth,
            min_count=args.min_count,
            max_requests=args.max_requests,
            seed_paths=seed_paths,
        )

        existing_slugs = {city.slug for city in db.query(City.slug).all()}
        added = 0
        updated = 0

        for location in locations:
            area = location["area"]
            name = location["display_name"]
            region = area[1] if len(area) > 1 else None

            base_slug = slugify(name)
            slug = base_slug
            existing = db.query(City).filter(City.slug == slug).first()
            if existing:
                if existing.name != name or existing.region != region:
                    existing.name = name
                    existing.region = region
                    updated += 1
                continue

            if slug in existing_slugs:
                if region:
                    base_slug = slugify(f"{name}-{region}")
                slug = unique_slug(base_slug, existing_slugs)

            city = City(
                slug=slug,
                name=name,
                region=region,
                display_order=args.display_order,
            )
            db.add(city)
            existing_slugs.add(slug)
            added += 1

        db.commit()
        print(f"Synced Adzuna locations: {added} added, {updated} updated")
        return 0

    except Exception as exc:
        db.rollback()
        print(f"Error syncing Adzuna locations: {exc}")
        return 1
    finally:
        await client.close()
        db.close()


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
