"""Test script for Adzuna API integration"""
import asyncio
import sys
from pathlib import Path

# Add the app directory to the path
sys.path.insert(0, str(Path(__file__).parent))

from app.services.adzuna_client import AdzunaAPIClient
from app.core.config import settings
from app.core.database import SessionLocal
from app.services.ingestion import JobIngestionService


async def test_adzuna_api():
    """Test Adzuna API connection and data fetching"""
    print("=" * 60)
    print("Testing Adzuna API Integration")
    print("=" * 60)

    # Check if credentials are configured
    if not settings.ADZUNA_APP_ID or not settings.ADZUNA_APP_KEY:
        print("\nERROR: Adzuna API credentials not configured!")
        print("Please set ADZUNA_APP_ID and ADZUNA_APP_KEY in your .env file")
        print("\nGet your credentials at: https://developer.adzuna.com/")
        return

    if (
        settings.ADZUNA_APP_ID == "your_app_id_here"
        or settings.ADZUNA_APP_KEY == "your_app_key_here"
    ):
        print("\nERROR: Please replace placeholder credentials with actual values")
        print("Get your credentials at: https://developer.adzuna.com/")
        return

    print(f"\n[OK] App ID configured: {settings.ADZUNA_APP_ID[:8]}...")
    print(f"[OK] App Key configured: {settings.ADZUNA_APP_KEY[:8]}...")

    # Initialize client
    client = AdzunaAPIClient(
        app_id=settings.ADZUNA_APP_ID, app_key=settings.ADZUNA_APP_KEY
    )

    # Test 1: Simple search for London
    print("\n" + "=" * 60)
    print("Test 1: Fetching jobs for London")
    print("=" * 60)

    try:
        result = await client.search_jobs(city="london", page=1, results_per_page=5)

        print(f"\n[OK] API call successful!")
        print(f"  Total jobs available: {result.get('count', 0)}")
        print(f"  Jobs returned: {len(result.get('results', []))}")

        # Display first few jobs
        jobs = result.get("results", [])
        if jobs:
            print("\nSample jobs:")
            for i, job in enumerate(jobs[:3], 1):
                print(f"\n  {i}. {job.get('title', 'N/A')}")
                print(f"     Company: {job.get('company', {}).get('display_name', 'N/A')}")
                print(f"     Location: {job.get('location', {}).get('display_name', 'N/A')}")
                salary_min = job.get("salary_min")
                salary_max = job.get("salary_max")
                if salary_min and salary_max:
                    print(f"     Salary: £{salary_min:,.0f} - £{salary_max:,.0f}")
                elif salary_min:
                    print(f"     Salary: £{salary_min:,.0f}+")
                else:
                    print(f"     Salary: Not specified")

    except Exception as e:
        print(f"\nERROR: Error fetching jobs: {e}")
        await client.close()
        return

    # Test 2: Transform data
    print("\n" + "=" * 60)
    print("Test 2: Testing data transformation")
    print("=" * 60)

    if jobs:
        first_job = jobs[0]
        transformed = client.transform_to_standard_format(first_job)

        print(f"\n[OK] Transformation successful!")
        print(f"\nTransformed job data:")
        print(f"  ID: {transformed['id']}")
        print(f"  Title: {transformed['title']}")
        print(f"  Company: {transformed['company']}")
        print(f"  City: {transformed['city']}")
        print(f"  Posted: {transformed['posted_date']}")
        print(f"  Source: {transformed['source']}")

    # Test 3: Test ingestion service (dry run)
    print("\n" + "=" * 60)
    print("Test 3: Testing ingestion service")
    print("=" * 60)

    try:
        db = SessionLocal()
        ingestion_service = JobIngestionService(db)

        # Initialize Adzuna
        initialized = await ingestion_service.initialize_adzuna()
        if initialized:
            print("\n[OK] Ingestion service initialized successfully!")

            # Get current stats
            stats = await ingestion_service.get_ingestion_stats()
            print(f"\nCurrent database stats:")
            print(f"  Total jobs: {stats['total_jobs']}")
            print(f"  Jobs by source: {stats['jobs_by_source']}")
            print(f"  Jobs by city (top 5): {dict(list(stats['jobs_by_city'].items())[:5])}")

            print("\nTo run actual ingestion, use:")
            print("   python backend/run_ingestion.py")
            print("   # OR for a specific city:")
            print("   python backend/run_ingestion.py --city london")
        else:
            print("\n[ERROR] Failed to initialize ingestion service")

        await ingestion_service.close()
        db.close()

    except Exception as e:
        print(f"\n[ERROR] Error testing ingestion service: {e}")

    # Clean up
    await client.close()

    print("\n" + "=" * 60)
    print("All tests completed!")
    print("=" * 60)


if __name__ == "__main__":
    asyncio.run(test_adzuna_api())
