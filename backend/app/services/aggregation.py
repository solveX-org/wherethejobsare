"""Metrics aggregation and relevance score computation"""
import pandas as pd
from datetime import datetime, timedelta, date
from typing import Dict, List
from sqlalchemy.orm import Session
from sqlalchemy import func, and_
from app.models import JobPosting, CityMetrics, CityRoleMetrics, CityTimeSeries
from app.core.config import settings


class MetricsAggregationService:
    """Service for computing city and role metrics"""

    # Relevance score weights (must sum to 1.0)
    WEIGHTS = {
        "volume": 0.40,
        "share": 0.30,
        "growth": 0.20,
        "salary": 0.10,
    }

    def __init__(self, db: Session):
        self.db = db

    def compute_all_metrics(self) -> Dict[str, int]:
        """Compute all metrics for all cities"""
        results = {
            "city_metrics": 0,
            "city_role_metrics": 0,
            "timeseries": 0,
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
            growth_score = self._normalize_score(trend_6m, -50, 100) if trend_6m is not None else 0.5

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
            trend = self._compute_role_trend(city_slug, role, months=6)
            if trend and (max_growth is None or trend > max_growth):
                max_growth = trend
                max_role = role

        return (max_role, max_growth) if max_role else (None, None)

    def _compute_role_trend(self, city_slug: str, role: str, months: int = 6) -> float:
        """Compute growth trend for role (percentage change)"""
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

        if first_half == 0:
            return 100.0 if second_half > 0 else 0.0

        return ((second_half - first_half) / first_half) * 100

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
