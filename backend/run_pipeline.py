#!/usr/bin/env python
"""Manually run the data pipeline"""
import asyncio
from app.services.scheduler import pipeline_scheduler


async def main():
    print("🚀 Running data pipeline manually...")
    await pipeline_scheduler.run_pipeline()
    print("✅ Pipeline completed!")


if __name__ == "__main__":
    asyncio.run(main())
