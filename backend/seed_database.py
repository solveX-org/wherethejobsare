#!/usr/bin/env python
"""Script to seed the database with initial data"""
from app.core.database import SessionLocal
from app.services.seed import seed_all


def main():
    print("Starting database seed...")
    db = SessionLocal()

    try:
        results = seed_all(db)
        print(f"\nDatabase seeded successfully:")
        print(f"  - Cities: {results['cities']} added")
        print(f"  - Roles: {results['roles']} added")
        print("\nNote: If counts are 0, data may already exist.")
    except Exception as e:
        print(f"Error seeding database: {e}")
        db.rollback()
    finally:
        db.close()


if __name__ == "__main__":
    main()
