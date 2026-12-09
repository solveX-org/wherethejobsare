"""Metrics aggregation and relevance score computation"""
import pandas as pd
from datetime import datetime, timedelta, date
from typing import Dict, List, Optional
from sqlalchemy.orm import Session
from sqlalchemy import func, and_
from app.models import (
    JobPosting,
    CityMetrics,
    CityRoleMetrics,
    CityTimeSeries,
    CityHistogram,
    CityCategoryData,
    CityGeodata,
    CitySalaryDistribution,
)
from app.core.config import settings
from app.services.adzuna_client import AdzunaAPIClient
import logging

logger = logging.getLogger(__name__)


class MetricsAggregationService:
    """Service for computing city and role metrics"""

    # Relevance score weights (must sum to 1.0)
    WEIGHTS = {
        "volume": 0.40,
        "share": 0.30,
        "growth": 0.20,
        "salary": 0.10,
    }

    # A role needs at least this many listings in the earlier half of the window to be
    # called "fastest growing"; otherwise 1 -> 80 listings reads as +7900% growth.
    MIN_BASE_LISTINGS = 10

    def __init__(self, db: Session):
        self.db = db

    def compute_all_metrics(self) -> Dict[str, int]:
        """Compute all metrics for all cities"""
        results = {
            "city_metrics": 0,
            "city_role_metrics": 0,
            "timeseries": 0,
            "adzuna_data": 0,
        }

        # Get list of cities
        cities = (
            self.db.query(JobPosting.city)
            .distinct()
            .all()
        )

        for (city_slug,) in cities:
            self.compute_city_metrics(city_slug)
            self.compute_city_role_metrics(city_slug)
            self.compute_city_timeseries(city_slug)
            results["city_metrics"] += 1

        self.db.commit()
        return results

    def compute_city_histogram_data(self, city_slug: str, months: int = 24) -> Dict[str, any]:
        """
        Compute histogram data from job postings in database

        Args:
            city_slug: City slug
            months: Number of months to include

        Returns:
            Dictionary with month -> job count mapping
        """
        cutoff_date = datetime.now().date() - timedelta(days=months * 30)

        # Get all jobs for this city within timeframe
        jobs = (
            self.db.query(JobPosting.posted_date)
            .filter(
                JobPosting.city == city_slug,
                JobPosting.posted_date >= cutoff_date
            )
            .all()
        )

        if not jobs:
            return {"month": {}}

        # Use pandas to group by month
        df = pd.DataFrame([j[0] for j in jobs], columns=['posted_date'])
        df['posted_date'] = pd.to_datetime(df['posted_date'])
        df['month'] = df['posted_date'].dt.to_period('M').dt.to_timestamp()

        monthly_counts = df.groupby('month').size().to_dict()

        # Convert to string keys for JSON storage
        histogram_data = {
            "month": {
                date.strftime('%Y-%m'): int(count)
                for date, count in monthly_counts.items()
            }
        }

        return histogram_data

    def compute_city_category_data(self, city_slug: str) -> Dict[str, any]:
        """
        Compute category breakdown from job postings

        Args:
            city_slug: City slug

        Returns:
            Dictionary with category data
        """
        # Get category counts
        category_counts = (
            self.db.query(
                JobPosting.category,
                func.count(JobPosting.id).label('count')
            )
            .filter(JobPosting.city == city_slug)
            .group_by(JobPosting.category)
            .all()
        )

        if not category_counts:
            return {}

        total = sum(c[1] for c in category_counts)

        return {
            "results": [
                {
                    "label": cat,
                    "count": count,
                    "percentage": (count / total) * 100
                }
                for cat, count in category_counts
            ]
        }

    def compute_city_salary_distribution(self, city_slug: str) -> Dict[str, int]:
        """
        Compute salary distribution from job postings

        Args:
            city_slug: City slug

        Returns:
            Dictionary with salary range -> job count
        """
        # Get all jobs with salary data
        jobs = (
            self.db.query(JobPosting.salary_min, JobPosting.salary_max)
            .filter(
                JobPosting.city == city_slug,
                JobPosting.salary_min.isnot(None),
                JobPosting.salary_max.isnot(None)
            )
            .all()
        )

        if not jobs:
            return {}

        # Define salary ranges (in thousands)
        ranges = [
            (0, 20000, "0-20k"),
            (20000, 30000, "20k-30k"),
            (30000, 40000, "30k-40k"),
            (40000, 50000, "40k-50k"),
            (50000, 60000, "50k-60k"),
            (60000, 70000, "60k-70k"),
            (70000, 80000, "70k-80k"),
            (80000, 100000, "80k-100k"),
            (100000, float('inf'), "100k+")
        ]

        distribution = {label: 0 for _, _, label in ranges}

        for salary_min, salary_max in jobs:
            # Use average of min and max
            avg_salary = (salary_min + salary_max) / 2

            for min_val, max_val, label in ranges:
                if min_val <= avg_salary < max_val:
                    distribution[label] += 1
                    break

        # Remove empty ranges
        return {k: v for k, v in distribution.items() if v > 0}

    async def _fetch_salary_history(self, city_slug: str, months: int) -> Dict[str, int]:
        """Average advertised salary per month from Adzuna's /history endpoint ({} if unavailable)."""
        from app.models import City

        if not (settings.ADZUNA_APP_ID and settings.ADZUNA_APP_KEY):
            return {}
        if getattr(self, "_adzuna", None) is None:
            self._adzuna = AdzunaAPIClient(settings.ADZUNA_APP_ID, settings.ADZUNA_APP_KEY)
        city = self.db.query(City).filter(City.slug == city_slug).first()
        data = await self._adzuna.get_histogram(city_slug, months=months, city_name=city.name if city else None)
        # Values are average salaries in GBP, keyed "YYYY-MM"
        history = {k[:7]: round(v) for k, v in (data.get("month") or {}).items() if v}
        # Adzuna's history includes the current, incomplete month. Its partial average is
        # not comparable with full months, so drop it rather than distort the last chart point.
        current_month = datetime.utcnow().strftime("%Y-%m")
        return {month: value for month, value in history.items() if month != current_month}

    async def fetch_and_store_adzuna_data(self, city_slug: str, months: int = 24) -> bool:
        """
        Compute and store analytical data for a city from database

        Args:
            city_slug: City slug (e.g., 'london')
            months: Number of months of histogram data to compute

        Returns:
            bool: True if successful, False otherwise
        """
        try:
            # Compute data from database
            histogram_data = self.compute_city_histogram_data(city_slug, months=months)
            salary_month = await self._fetch_salary_history(city_slug, months)
            if salary_month:
                histogram_data["salary_month"] = salary_month
            category_data = self.compute_city_category_data(city_slug)
            salary_data = self.compute_city_salary_distribution(city_slug)

            # Store histogram data
            histogram = self.db.query(CityHistogram).filter(
                CityHistogram.city_slug == city_slug
            ).first()

            if histogram:
                histogram.histogram_data = histogram_data
                histogram.months = months
                histogram.last_updated = datetime.now()
            else:
                histogram = CityHistogram(
                    city_slug=city_slug,
                    histogram_data=histogram_data,
                    months=months
                )
                self.db.add(histogram)

            # Store category data
            category = self.db.query(CityCategoryData).filter(
                CityCategoryData.city_slug == city_slug
            ).first()

            if category:
                category.category_data = category_data
                category.last_updated = datetime.now()
            else:
                category = CityCategoryData(
                    city_slug=city_slug,
                    category_data=category_data
                )
                self.db.add(category)

            # Store geodata (empty for now - not computed from job postings)
            geo = self.db.query(CityGeodata).filter(
                CityGeodata.city_slug == city_slug
            ).first()

            if geo:
                geo.geodata = {}
                geo.last_updated = datetime.now()
            else:
                geo = CityGeodata(
                    city_slug=city_slug,
                    geodata={}
                )
                self.db.add(geo)

            # Store salary distribution
            salary_dist = self.db.query(CitySalaryDistribution).filter(
                CitySalaryDistribution.city_slug == city_slug
            ).first()

            if salary_dist:
                salary_dist.salary_data = salary_data
                salary_dist.last_updated = datetime.now()
            else:
                salary_dist = CitySalaryDistribution(
                    city_slug=city_slug,
                    salary_data=salary_data
                )
                self.db.add(salary_dist)

            self.db.commit()
            logger.info(f"Successfully computed and stored data for {city_slug}")
            return True

        except Exception as e:
            logger.error(f"Error computing/storing data for {city_slug}: {e}")
            self.db.rollback()
            return False

    async def fetch_all_adzuna_data(self, months: int = 24) -> Dict[str, int]:
        """
        Fetch and store Adzuna data for all cities

        Args:
            months: Number of months of histogram data to fetch

        Returns:
            Dict with success/failure counts
        """
        from app.models import City

        cities = self.db.query(City.slug).all()

        results = {
            "success": 0,
            "failed": 0,
        }

        try:
            for (city_slug,) in cities:
                success = await self.fetch_and_store_adzuna_data(city_slug, months=months)
                if success:
                    results["success"] += 1
                else:
                    results["failed"] += 1
        finally:
            if getattr(self, "_adzuna", None) is not None:
                await self._adzuna.close()
                self._adzuna = None

        return results

    def compute_city_metrics(self, city_slug: str) -> None:
        """Compute and store city-level KPIs"""
        # Get date range
        date_range = self._get_data_date_range(city_slug)
        if not date_range:
            return

        # Total jobs
        total_jobs = (
            self.db.query(func.count(JobPosting.id))
            .filter(JobPosting.city == city_slug)
            .scalar()
        )

        # Category shares
        category_data = (
            self.db.query(
                JobPosting.category,
                func.count(JobPosting.id).label("count")
            )
            .filter(JobPosting.city == city_slug)
            .group_by(JobPosting.category)
            .all()
        )

        category_shares = {cat: count / total_jobs for cat, count in category_data}
        top_category = max(category_data, key=lambda x: x[1])[0] if category_data else None

        # Fastest growing role (6-month trend)
        fastest_growing = self._get_fastest_growing_role(city_slug)

        # Median salary
        median_salary = (
            self.db.query(func.avg((JobPosting.salary_min + JobPosting.salary_max) / 2))
            .filter(
                JobPosting.city == city_slug,
                JobPosting.salary_min.isnot(None),
                JobPosting.salary_max.isnot(None)
            )
            .scalar()
        )

        # Update or create metrics
        metrics = (
            self.db.query(CityMetrics)
            .filter(CityMetrics.city_slug == city_slug)
            .first()
        )

        if metrics:
            metrics.total_jobs = total_jobs
            metrics.top_category = top_category
            metrics.top_category_share = category_shares.get(top_category) if top_category else None
            metrics.fastest_growing_role = fastest_growing[0] if fastest_growing else None
            metrics.fastest_growing_role_growth = fastest_growing[1] if fastest_growing else None
            metrics.median_salary = median_salary
            metrics.category_shares = category_shares
            metrics.last_updated = datetime.now()
            metrics.data_period_start = date_range[0]
            metrics.data_period_end = date_range[1]
        else:
            metrics = CityMetrics(
                city_slug=city_slug,
                total_jobs=total_jobs,
                top_category=top_category,
                top_category_share=category_shares.get(top_category) if top_category else None,
                fastest_growing_role=fastest_growing[0] if fastest_growing else None,
                fastest_growing_role_growth=fastest_growing[1] if fastest_growing else None,
                median_salary=median_salary,
                category_shares=category_shares,
                data_period_start=date_range[0],
                data_period_end=date_range[1]
            )
            self.db.add(metrics)

    def compute_city_role_metrics(self, city_slug: str) -> None:
        """Compute and store city-role relevance scores"""
        # Get all roles in this city
        role_data = (
            self.db.query(
                JobPosting.title_normalized,
                JobPosting.category,
                func.count(JobPosting.id).label("count")
            )
            .filter(JobPosting.city == city_slug)
            .group_by(JobPosting.title_normalized, JobPosting.category)
            .all()
        )

        if not role_data:
            return

        total_city_jobs = sum(r[2] for r in role_data)

        # Compute scores for each role
        role_scores = []

        for role, category, count in role_data:
            # Volume score (0-1)
            volume_score = self._normalize_score(count, 0, max(r[2] for r in role_data))

            # Share score (0-1)
            share = count / total_city_jobs
            share_score = self._normalize_score(share, 0, max(r[2] / total_city_jobs for r in role_data))

            # Growth score (0-1)
            trend_6m = self._compute_role_trend(city_slug, role, months=6)
            # Trend is a ratio (e.g., 0.25 = +25%). Normalize against a reasonable band.
            growth_score = self._normalize_score(trend_6m, -0.5, 1.0) if trend_6m is not None else 0.5

            # Salary score (0-1)
            salary_median = self._get_role_salary(city_slug, role)
            salary_score = self._normalize_score(
                salary_median, 20000, 100000
            ) if salary_median else 0

            # Compute final relevance score (0-100)
            relevance_score = (
                self.WEIGHTS["volume"] * volume_score +
                self.WEIGHTS["share"] * share_score +
                self.WEIGHTS["growth"] * growth_score +
                self.WEIGHTS["salary"] * salary_score
            ) * 100

            role_scores.append({
                "role": role,
                "category": category,
                "count": count,
                "share": share,
                "trend_6m": trend_6m,
                "salary_median": salary_median,
                "volume_score": volume_score,
                "share_score": share_score,
                "growth_score": growth_score,
                "salary_score": salary_score,
                "relevance_score": relevance_score,
            })

        # Sort by relevance score and assign ranks
        role_scores.sort(key=lambda x: x["relevance_score"], reverse=True)

        # Delete existing metrics for this city
        self.db.query(CityRoleMetrics).filter(
            CityRoleMetrics.city_slug == city_slug
        ).delete()

        # Insert new metrics
        for rank, score_data in enumerate(role_scores, start=1):
            metrics = CityRoleMetrics(
                city_slug=city_slug,
                role_normalized=score_data["role"],
                category=score_data["category"],
                job_count=score_data["count"],
                job_share=score_data["share"] * 100,  # Store as percentage
                trend_6m=score_data["trend_6m"],
                salary_median=score_data["salary_median"],
                volume_score=score_data["volume_score"],
                share_score=score_data["share_score"],
                growth_score=score_data["growth_score"],
                salary_score=score_data["salary_score"],
                relevance_score=score_data["relevance_score"],
                rank=rank
            )
            self.db.add(metrics)

    def compute_city_timeseries(self, city_slug: str) -> None:
        """Compute weekly timeseries data"""
        # Fetch all job posting dates for this city
        jobs = (
            self.db.query(JobPosting.posted_date, JobPosting.category)
            .filter(JobPosting.city == city_slug)
            .all()
        )

        if not jobs:
            return

        # Use pandas to group by week (database-agnostic)
        df = pd.DataFrame(jobs, columns=['posted_date', 'category'])

        # Convert to datetime if needed
        df['posted_date'] = pd.to_datetime(df['posted_date'])

        # Group by week (Monday start)
        df['week_start'] = df['posted_date'].dt.to_period('W-MON').dt.start_time.dt.date

        # Aggregate by week
        weekly_counts = df.groupby('week_start').size()

        # Delete existing timeseries
        self.db.query(CityTimeSeries).filter(
            CityTimeSeries.city_slug == city_slug
        ).delete()

        # Insert new timeseries
        for week_start, count in weekly_counts.items():
            timeseries = CityTimeSeries(
                city_slug=city_slug,
                week_start=week_start,
                total_jobs=int(count)
            )
            self.db.add(timeseries)

    # Helper methods

    def _normalize_score(self, value: float, min_val: float, max_val: float) -> float:
        """Normalize value to 0-1 range"""
        if max_val == min_val:
            return 0.5
        return max(0, min(1, (value - min_val) / (max_val - min_val)))

    def _get_data_date_range(self, city_slug: str):
        """Get min and max posted_date for city"""
        result = (
            self.db.query(
                func.min(JobPosting.posted_date),
                func.max(JobPosting.posted_date)
            )
            .filter(JobPosting.city == city_slug)
            .first()
        )
        return result if result[0] and result[1] else None

    def _get_fastest_growing_role(self, city_slug: str):
        """Get role with highest 6-month growth"""
        # Simplified implementation - would need more sophisticated trending
        roles = (
            self.db.query(JobPosting.title_normalized)
            .filter(JobPosting.city == city_slug)
            .distinct()
            .all()
        )

        max_growth = None
        max_role = None

        for (role,) in roles:
            trend = self._compute_role_trend(city_slug, role, months=6, min_base=self.MIN_BASE_LISTINGS)
            if trend and (max_growth is None or trend > max_growth):
                max_growth = trend
                max_role = role

        return (max_role, max_growth) if max_role else (None, None)

    def _compute_role_trend(self, city_slug: str, role: str, months: int = 6, min_base: int = 0):
        """Compute growth trend for role (ratio change)"""
        cutoff_date = datetime.now().date() - timedelta(days=months * 30)
        midpoint_date = cutoff_date + timedelta(days=months * 15)

        # Count in first half vs second half
        first_half = (
            self.db.query(func.count(JobPosting.id))
            .filter(
                JobPosting.city == city_slug,
                JobPosting.title_normalized == role,
                JobPosting.posted_date >= cutoff_date,
                JobPosting.posted_date < midpoint_date
            )
            .scalar() or 0
        )

        second_half = (
            self.db.query(func.count(JobPosting.id))
            .filter(
                JobPosting.city == city_slug,
                JobPosting.title_normalized == role,
                JobPosting.posted_date >= midpoint_date
            )
            .scalar() or 0
        )

        if first_half < min_base:
            return None  # too few listings to call a trend

        if first_half == 0:
            return 1.0 if second_half > 0 else 0.0

        return (second_half - first_half) / first_half

    def _get_role_salary(self, city_slug: str, role: str) -> float:
        """Get median salary for role in city"""
        avg_salary = (
            self.db.query(func.avg((JobPosting.salary_min + JobPosting.salary_max) / 2))
            .filter(
                JobPosting.city == city_slug,
                JobPosting.title_normalized == role,
                JobPosting.salary_min.isnot(None),
                JobPosting.salary_max.isnot(None)
            )
            .scalar()
        )
        return avg_salary
