#!/usr/bin/env python
"""Create sample job posting data for testing"""
import random
from datetime import datetime, timedelta
from app.core.database import SessionLocal
from app.models import JobPosting, City, Role


def create_sample_jobs(db, num_jobs=500):
    """Create sample job postings"""

    # Get cities and roles
    cities = db.query(City).all()
    roles = db.query(Role).all()

    if not cities or not roles:
        print("Error: Please seed cities and roles first!")
        return 0

    print(f"Creating {num_jobs} sample job postings...")

    companies = [
        "TechCorp Ltd", "Digital Solutions", "Innovation Labs", "Future Systems",
        "Global Tech", "StartUp Inc", "Enterprise Co", "Smart Solutions",
        "NextGen Tech", "Cloud Services", "Data Dynamics", "AI Innovations"
    ]

    count = 0
    for i in range(num_jobs):
        # Random city and role
        city = random.choice(cities)
        role = random.choice(roles)

        # Random company
        company = random.choice(companies)

        # Add some seniority variation to titles
        seniority = random.choice(["", "Junior ", "Senior ", "Lead ", "Principal "])
        title = f"{seniority}{role.normalized_title}"

        # Random salary (some jobs don't have salary)
        has_salary = random.random() > 0.3  # 70% have salary
        if has_salary:
            base_salary = random.randint(20000, 80000)
            salary_min = base_salary
            salary_max = base_salary + random.randint(5000, 20000)
        else:
            salary_min = None
            salary_max = None

        # Random date in last 6 months
        days_ago = random.randint(0, 180)
        posted_date = (datetime.now() - timedelta(days=days_ago)).date()

        # Create job posting
        job = JobPosting(
            job_id=f"SAMPLE_{i}",
            source="sample_data",
            title_raw=title,
            description=f"Sample job description for {title} at {company}",
            company=company,
            title_normalized=role.normalized_title,
            category=role.category,
            city=city.slug,
            region=city.region,
            salary_min=salary_min,
            salary_max=salary_max,
            salary_currency="GBP",
            posted_date=posted_date,
        )

        db.add(job)
        count += 1

        # Commit in batches
        if count % 100 == 0:
            db.commit()
            print(f"  Created {count} jobs...")

    db.commit()
    return count


def main():
    print("Creating sample job data...")
    db = SessionLocal()

    try:
        # Check if sample data already exists
        existing = db.query(JobPosting).filter(JobPosting.source == "sample_data").count()
        if existing > 0:
            print(f"\n⚠️  {existing} sample jobs already exist.")
            response = input("Delete and recreate? (y/n): ")
            if response.lower() == 'y':
                db.query(JobPosting).filter(JobPosting.source == "sample_data").delete()
                db.commit()
                print("Deleted existing sample data.")
            else:
                print("Keeping existing data.")
                return

        # Create sample jobs
        count = create_sample_jobs(db, num_jobs=500)

        print(f"\n✅ Created {count} sample job postings!")
        print("\nNext steps:")
        print("1. Run the data pipeline to compute metrics:")
        print('   docker-compose exec backend python -c "from app.services.scheduler import pipeline_scheduler; import asyncio; asyncio.run(pipeline_scheduler.run_now())"')
        print("\n   OR locally:")
        print('   python -c "from app.services.scheduler import pipeline_scheduler; import asyncio; asyncio.run(pipeline_scheduler.run_now())"')
        print("\n2. Refresh your frontend to see the data!")

    except Exception as e:
        print(f"Error: {e}")
        db.rollback()
    finally:
        db.close()


if __name__ == "__main__":
    main()
