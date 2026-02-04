"""Adzuna API client for fetching UK job postings"""
import httpx
import asyncio
from typing import List, Dict, Any, Optional
from datetime import datetime
import logging

logger = logging.getLogger(__name__)


class AdzunaAPIClient:
    """Client for interacting with Adzuna Job Search API"""

    BASE_URL = "https://api.adzuna.com/v1/api/jobs"
    COUNTRY_CODE = "gb"  # United Kingdom

    # UK city mappings to Adzuna location search format (legacy defaults)
    CITY_LOCATIONS = {
        "london": "London",
        "manchester": "Manchester",
        "birmingham": "Birmingham",
        "leeds": "Leeds",
        "bristol": "Bristol",
        "cardiff": "Cardiff",
        "edinburgh": "Edinburgh",
        "glasgow": "Glasgow",
        "nottingham": "Nottingham",
        "sheffield": "Sheffield",
    }

    def __init__(self, app_id: str, app_key: str):
        """
        Initialize Adzuna API client

        Args:
            app_id: Adzuna application ID
            app_key: Adzuna API key
        """
        self.app_id = app_id
        self.app_key = app_key
        # Adzuna geodata can be slower; give it more room.
        self.client = httpx.AsyncClient(timeout=httpx.Timeout(60.0, connect=10.0))

    def _resolve_location_name(self, city_slug: str, city_name: Optional[str] = None) -> str:
        """Resolve a city slug to a human-readable Adzuna location name."""
        if city_name:
            return city_name
        if city_slug in self.CITY_LOCATIONS:
            return self.CITY_LOCATIONS[city_slug]
        return city_slug.replace("-", " ").title()

    def _build_location_params(self, location_path: List[str]) -> Dict[str, str]:
        """
        Build location parameters for Adzuna regional endpoints.

        location_path should exclude the country (location0).
        """
        params: Dict[str, str] = {"location0": "UK"}
        for idx, segment in enumerate(location_path, start=1):
            params[f"location{idx}"] = segment
        return params

    async def search_jobs(
        self,
        city: str,
        page: int = 1,
        results_per_page: int = 50,
        days_ago: int = 7,
        what: Optional[str] = None,
        city_name: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Search for jobs in a specific city

        Args:
            city: City slug (e.g., 'london', 'manchester')
            page: Page number (1-indexed)
            results_per_page: Number of results per page (max 100)
            days_ago: Only show jobs posted within this many days
            what: Optional keyword search

        Returns:
            Dict containing job results and metadata
        """
        location_name = self._resolve_location_name(city, city_name=city_name)

        params = {
            "app_id": self.app_id,
            "app_key": self.app_key,
            "results_per_page": min(results_per_page, 100),
            "where": location_name,
            "max_days_old": days_ago,
            "sort_by": "date",  # Most recent first
        }

        if what:
            params["what"] = what

        url = f"{self.BASE_URL}/{self.COUNTRY_CODE}/search/{page}"

        try:
            response = await self.client.get(url, params=params)
            response.raise_for_status()
            data = response.json()

            logger.info(
                f"Fetched {len(data.get('results', []))} jobs for {location_name} "
                f"(page {page}, total count: {data.get('count', 0)})"
            )

            return data

        except httpx.HTTPStatusError as e:
            logger.error(f"HTTP error fetching jobs from Adzuna: {e}")
            logger.error(f"Response: {e.response.text}")
            raise
        except httpx.RequestError as e:
            logger.error(f"Request error fetching jobs from Adzuna: {e}")
            raise
        except Exception as e:
            logger.error(f"Unexpected error fetching jobs from Adzuna: {e}")
            raise

    async def fetch_all_jobs_for_city(
        self,
        city: str,
        max_results: int = 500,
        days_ago: int = 7,
        city_name: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        """
        Fetch all available jobs for a city (with pagination)

        Args:
            city: City slug
            max_results: Maximum number of results to fetch
            days_ago: Only show jobs posted within this many days

        Returns:
            List of job dictionaries with city_slug added
        """
        all_jobs = []
        page = 1
        results_per_page = 50

        while len(all_jobs) < max_results:
            data = await self.search_jobs(
                city=city,
                page=page,
                results_per_page=results_per_page,
                days_ago=days_ago,
                city_name=city_name,
            )

            results = data.get("results", [])
            if not results:
                break

            # Add the city_slug to each job for proper mapping
            for job in results:
                job['_city_slug'] = city

            all_jobs.extend(results)

            # Check if we've reached the end
            total_count = data.get("count", 0)
            if len(all_jobs) >= total_count or len(all_jobs) >= max_results:
                break

            page += 1

        logger.info(f"Fetched total of {len(all_jobs)} jobs for {city}")
        return all_jobs[:max_results]

    def transform_to_standard_format(self, adzuna_job: Dict[str, Any]) -> Dict[str, Any]:
        """
        Transform Adzuna job format to CityJob standard format

        Adzuna job fields:
        - id: string
        - title: string
        - location: dict with area, display_name
        - description: string (HTML)
        - created: ISO datetime string
        - company: dict with display_name
        - salary_min: float
        - salary_max: float
        - contract_type: string (permanent, contract, etc.)
        - category: dict with label, tag

        Args:
            adzuna_job: Raw job data from Adzuna API

        Returns:
            Standardized job dictionary
        """
        # Extract salary information
        salary_min = adzuna_job.get("salary_min")
        salary_max = adzuna_job.get("salary_max")

        # Extract location
        location = adzuna_job.get("location", {})
        location_display = location.get("display_name", "")
        location_area = location.get("area", [])

        # Get city from the search query (more reliable than parsing location)
        # This is set in fetch_all_jobs_for_city method
        city = adzuna_job.get("_city_slug", "")

        # Fallback: try to extract from location_display_name or area
        if not city:
            # Try to parse from display_name (e.g., "London, UK" -> "london")
            if location_display and "," in location_display:
                city_name = location_display.split(",")[0].strip().lower()
                # Map to known city slugs
                city_map = {v.lower(): k for k, v in self.CITY_LOCATIONS.items()}
                city = city_map.get(city_name, "")

            # Last resort: use location_area
            if not city and location_area and len(location_area) > 0:
                city = location_area[0]

        # Extract company
        company_data = adzuna_job.get("company", {})
        company = company_data.get("display_name", "")

        # Extract category
        category_data = adzuna_job.get("category", {})
        category = category_data.get("label", "Uncategorized")

        # Parse posted date
        created_str = adzuna_job.get("created")
        posted_date = self._parse_date(created_str)

        return {
            "id": str(adzuna_job.get("id", "")),
            "source": "adzuna",
            "title": adzuna_job.get("title", ""),
            "description": adzuna_job.get("description", ""),
            "company": company,
            "location": location_display,
            "city": city,
            "region": None,  # Adzuna doesn't provide UK region directly
            "salary_min": salary_min,
            "salary_max": salary_max,
            "salary_currency": "GBP",
            "posted_date": posted_date,
            "contract_type": adzuna_job.get("contract_type"),
            "category_raw": category,
            "redirect_url": adzuna_job.get("redirect_url", ""),
        }

    def _parse_date(self, date_str: Optional[str]) -> str:
        """
        Parse Adzuna date format to ISO date string

        Args:
            date_str: ISO datetime string from Adzuna

        Returns:
            ISO date string (YYYY-MM-DD)
        """
        if not date_str:
            return datetime.now().date().isoformat()

        try:
            # Adzuna returns ISO format: "2026-01-28T10:30:00Z"
            dt = datetime.fromisoformat(date_str.replace("Z", "+00:00"))
            return dt.date().isoformat()
        except (ValueError, AttributeError):
            return datetime.now().date().isoformat()

    async def get_histogram(
        self,
        city: str,
        months: int = 24,
        city_name: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Get historical job volume data (histogram) for a city

        Args:
            city: City slug (e.g., 'london')
            months: Number of months of history to fetch (default 24 for 2 years)

        Returns:
            Dictionary with histogram data: {"month": count, ...}
        """
        location_name = self._resolve_location_name(city, city_name=city_name)

        url = f"{self.BASE_URL}/{self.COUNTRY_CODE}/history"
        params = {
            "app_id": self.app_id,
            "app_key": self.app_key,
            "location0": "UK",
            "location1": location_name,
            "months": months,
        }

        try:
            response = await self.client.get(url, params=params)
            response.raise_for_status()
            data = response.json()

            logger.info(f"Fetched histogram data for {location_name}: {len(data.get('month', {}))} months")
            return data

        except Exception as e:
            logger.error(f"Error fetching histogram for {city}: {e}")
            return {"month": {}}

    async def get_category_breakdown(
        self,
        city: str,
        city_name: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Get job category breakdown for a city

        Args:
            city: City slug

        Returns:
            Dictionary with category counts
        """
        location_name = self._resolve_location_name(city, city_name=city_name)

        url = f"{self.BASE_URL}/{self.COUNTRY_CODE}/category"
        params = {
            "app_id": self.app_id,
            "app_key": self.app_key,
            "location0": "UK",
            "location1": location_name,
        }

        try:
            response = await self.client.get(url, params=params)
            response.raise_for_status()
            data = response.json()

            logger.info(f"Fetched category breakdown for {location_name}")
            return data

        except Exception as e:
            logger.error(f"Error fetching categories for {city}: {e}")
            return {}

    async def get_geodata(
        self,
        city: str,
        city_name: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Get geographic salary and job volume data for a city

        Args:
            city: City slug

        Returns:
            Dictionary with geographic data including salary info
        """
        location_name = self._resolve_location_name(city, city_name=city_name)

        url = f"{self.BASE_URL}/{self.COUNTRY_CODE}/geodata"
        params = {
            "app_id": self.app_id,
            "app_key": self.app_key,
            "location0": "UK",
            "location1": location_name,
        }

        try:
            response = await self.client.get(url, params=params)
            response.raise_for_status()
            data = response.json()

            logger.info(f"Fetched geodata for {location_name}")
            return data

        except Exception as e:
            logger.error(f"Error fetching geodata for {city}: {e}")
            return {}

    async def get_salary_histogram(
        self,
        city: str,
        city_name: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Get salary distribution histogram for a city

        Args:
            city: City slug

        Returns:
            Dictionary with salary ranges and counts
        """
        location_name = self._resolve_location_name(city, city_name=city_name)
        url = f"{self.BASE_URL}/{self.COUNTRY_CODE}/history"
        params = {
            "app_id": self.app_id,
            "app_key": self.app_key,
            "location0": "UK",
            "location1": location_name,
            "content-type": "application/json",
        }

        try:
            response = await self.client.get(url, params=params)
            response.raise_for_status()
            data = response.json()

            # Extract salary histogram from response
            salary_data = data.get("salary_histogram", {})
            logger.info(f"Fetched salary histogram for {location_name}")
            return salary_data

        except Exception as e:
            logger.error(f"Error fetching salary histogram for {city}: {e}")
            return {}

    async def get_geodata_by_path(self, location_path: List[str]) -> Dict[str, Any]:
        """
        Get geographic data for a hierarchical location path.

        Args:
            location_path: Location path excluding the country (e.g., ["England", "London"])

        Returns:
            Dictionary with geographic data including child locations
        """
        url = f"{self.BASE_URL}/{self.COUNTRY_CODE}/geodata"
        params = {
            "app_id": self.app_id,
            "app_key": self.app_key,
        }
        params.update(self._build_location_params(location_path))

        for attempt in range(3):
            try:
                response = await self.client.get(url, params=params)
                response.raise_for_status()
                data = response.json()
                logger.info(
                    "Fetched geodata for path: %s",
                    " > ".join(["UK"] + location_path) if location_path else "UK",
                )
                return data
            except httpx.ReadTimeout as e:
                logger.warning(
                    "Read timeout fetching geodata for path %s (attempt %s/3)",
                    location_path,
                    attempt + 1,
                )
                if attempt < 2:
                    await asyncio.sleep(1.5 * (attempt + 1))
                    continue
                logger.error("Giving up on geodata path %s after retries: %s", location_path, e)
                return {}
            except httpx.HTTPStatusError as e:
                logger.error(
                    "HTTP error fetching geodata for path %s: %s",
                    location_path,
                    e,
                )
                logger.error("Response status: %s", e.response.status_code)
                logger.error("Response text: %s", e.response.text)
                return {}
            except httpx.RequestError as e:
                logger.error(
                    "Request error fetching geodata for path %s: %s (%s)",
                    location_path,
                    e,
                    type(e).__name__,
                )
                return {}
            except Exception as e:
                logger.error(
                    "Error fetching geodata for path %s: %s (%s)",
                    location_path,
                    e,
                    type(e).__name__,
                )
                return {}

        return {}

    async def close(self):
        """Close HTTP client"""
        await self.client.aclose()
