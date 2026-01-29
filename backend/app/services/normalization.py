"""Job posting normalization service"""
from typing import Dict, Optional, Tuple
from sqlalchemy.orm import Session
from app.models import JobPosting, Role, City


class JobNormalizationService:
    """Service for normalizing job titles and locations"""

    # Mapping for common city name variations
    CITY_MAPPINGS = {
        "london": "london",
        "greater london": "london",
        "manchester": "manchester",
        "greater manchester": "manchester",
        "birmingham": "birmingham",
        "leeds": "leeds",
        "bristol": "bristol",
        "cardiff": "cardiff",
        "edinburgh": "edinburgh",
        "glasgow": "glasgow",
        "nottingham": "nottingham",
        "sheffield": "sheffield",
    }

    def __init__(self, db: Session):
        self.db = db
        self._load_role_taxonomy()
        self._load_city_taxonomy()

    def _load_role_taxonomy(self):
        """Load role taxonomy from database"""
        roles = self.db.query(Role).all()
        self.role_map = {}

        for role in roles:
            # Map normalized title to itself
            self.role_map[role.normalized_title.lower()] = (
                role.normalized_title,
                role.category,
            )

            # Map synonyms
            if role.synonyms:
                synonyms = [s.strip() for s in role.synonyms.split(",")]
                for synonym in synonyms:
                    self.role_map[synonym.lower()] = (
                        role.normalized_title,
                        role.category,
                    )

    def _load_city_taxonomy(self):
        """Load city taxonomy from database"""
        cities = self.db.query(City).all()
        self.city_map = {city.name.lower(): city.slug for city in cities}

    def normalize_title(self, title_raw: str) -> Tuple[str, str]:
        """
        Normalize job title to canonical form
        Returns (normalized_title, category)
        """
        title_lower = title_raw.lower().strip()

        # Try exact match first
        if title_lower in self.role_map:
            return self.role_map[title_lower]

        # Try partial matching (contains)
        for key, (norm_title, category) in self.role_map.items():
            if key in title_lower or title_lower in key:
                return norm_title, category

        # Default fallback
        return self._extract_base_title(title_raw), "Other"

    def _extract_base_title(self, title: str) -> str:
        """Extract base title by removing seniority prefixes"""
        title = title.strip()

        # Remove common prefixes
        prefixes = ["senior", "junior", "lead", "principal", "staff", "graduate", "entry level"]
        title_lower = title.lower()

        for prefix in prefixes:
            if title_lower.startswith(prefix + " "):
                return title[len(prefix) + 1 :].strip()

        return title

    def normalize_city(self, location: str) -> Optional[str]:
        """
        Normalize location to canonical city slug
        Returns city slug or None if not recognized
        """
        location_lower = location.lower().strip()

        # Try direct mapping
        if location_lower in self.CITY_MAPPINGS:
            return self.CITY_MAPPINGS[location_lower]

        # Try city taxonomy
        if location_lower in self.city_map:
            return self.city_map[location_lower]

        # Try partial match
        for city_name, city_slug in self.city_map.items():
            if city_name in location_lower or location_lower in city_name:
                return city_slug

        return None

    def normalize_job_posting(self, job_posting: JobPosting) -> bool:
        """
        Normalize a job posting in place
        Returns True if successful, False if should be skipped
        """
        # Normalize title
        normalized_title, category = self.normalize_title(job_posting.title_raw)
        job_posting.title_normalized = normalized_title
        job_posting.category = category

        # Normalize city
        city_slug = self.normalize_city(job_posting.city)
        if not city_slug:
            # Skip jobs that aren't in our target cities
            return False

        job_posting.city = city_slug

        return True

    def normalize_all_pending(self, batch_size: int = 1000) -> int:
        """
        Normalize all job postings that haven't been normalized
        Returns count of normalized postings
        """
        # Find postings with category = 'Uncategorized' (placeholder from ingestion)
        pending = (
            self.db.query(JobPosting)
            .filter(JobPosting.category == "Uncategorized")
            .limit(batch_size)
            .all()
        )

        normalized_count = 0

        for job_posting in pending:
            if self.normalize_job_posting(job_posting):
                normalized_count += 1
            else:
                # Remove jobs that can't be normalized (not in target cities)
                self.db.delete(job_posting)

        self.db.commit()
        return normalized_count
