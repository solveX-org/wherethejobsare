# CityJob Index

A city-first job-market dashboard that shows which roles are most in demand across UK cities.

## Overview

CityJob Index helps users decide where to focus their job search or relocation by showing which roles dominate each city and how cities differ. The platform provides data-driven insights on job volumes, salaries, and trends across 10 major UK cities.

## Tech Stack

**Backend:**
- FastAPI (Python)
- PostgreSQL
- Redis (caching)
- SQLAlchemy (ORM)
- Pandas (data processing)

**Frontend:**
- Next.js 14 (React)
- TypeScript
- Tailwind CSS
- Recharts (data visualization)

**DevOps:**
- Docker & Docker Compose
- Alembic (database migrations)

## Project Structure

```
cityjob/
├── backend/
│   ├── app/
│   │   ├── api/v1/          # API endpoints
│   │   ├── models/          # Database models
│   │   ├── schemas/         # Pydantic schemas
│   │   ├── services/        # Business logic (ingestion, normalization, aggregation)
│   │   └── core/            # Config, database, cache
│   ├── alembic/             # Database migrations
│   ├── main.py              # FastAPI application
│   └── requirements.txt
├── frontend/
│   └── src/
│       ├── app/             # Next.js pages (App Router)
│       ├── components/      # React components
│       ├── lib/             # API client
│       └── types/           # TypeScript types
└── docker-compose.yml
```

## Getting Started

### Prerequisites

- Docker and Docker Compose
- Python 3.11+ (for local development)
- Node.js 20+ (for local development)

### Quick Start with Docker

1. **Clone the repository and navigate to the project directory**

2. **Start all services:**
   ```bash
   docker-compose up -d
   ```

   This will start:
   - PostgreSQL (port 5432)
   - Redis (port 6379)
   - Backend API (port 8000)
   - Frontend (port 3000)

3. **Initialize the database:**
   ```bash
   docker-compose exec backend alembic upgrade head
   ```

4. **Seed initial data (cities and roles):**
   ```bash
   docker-compose exec backend python seed_database.py
   ```

5. **Access the application:**
   - Frontend: http://localhost:3000
   - API: http://localhost:8000
   - API Docs: http://localhost:8000/v1/docs

### Local Development Setup

#### Backend

1. **Create virtual environment:**
   ```bash
   cd backend
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```

2. **Install dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

3. **Set up environment variables:**
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

4. **Run migrations:**
   ```bash
   alembic upgrade head
   ```

5. **Seed initial data:**
   ```bash
   python seed_database.py
   ```

6. **Start the server:**
   ```bash
   python main.py
   ```

   The API will be available at http://localhost:8000

#### Frontend

1. **Install dependencies:**
   ```bash
   cd frontend
   npm install
   ```

2. **Start development server:**
   ```bash
   npm run dev
   ```

   The frontend will be available at http://localhost:3000

## Database Setup

### Running Migrations

Create a new migration:
```bash
cd backend
alembic revision --autogenerate -m "Description of changes"
```

Apply migrations:
```bash
alembic upgrade head
```

Rollback migration:
```bash
alembic downgrade -1
```

### Seeding Initial Data

Run the seed script to populate initial data:

```bash
# Using Docker
docker-compose exec backend python seed_database.py

# Or locally
cd backend
python seed_database.py
```

This will seed:
1. **Cities** - The 10 target UK cities (London, Manchester, Birmingham, etc.)
2. **Roles** - Initial role taxonomy with ~30 common UK job roles and categories

After seeding, you'll need to add job posting data from your sources before the data pipeline can generate metrics.

## Data Pipeline

The data pipeline runs on a schedule (configured via `DATA_REFRESH_SCHEDULE` in `.env`):

1. **Ingestion** - Fetch job postings from external sources
2. **Dedupe** - Remove duplicates based on (source, job_id)
3. **Normalization** - Map titles to canonical roles and locations to cities
4. **Aggregation** - Compute metrics and relevance scores
5. **Serve** - API reads from pre-computed analytics tables

### Manual Pipeline Execution

```bash
docker-compose exec backend python -c "
from app.services.scheduler import pipeline_scheduler
import asyncio
asyncio.run(pipeline_scheduler.run_now())
"
```

## API Endpoints

### V1 Endpoints

- `GET /v1/cities` - List all cities with headline stats
- `GET /v1/cities/{city_slug}` - City detail with KPIs and trends
- `GET /v1/roles/cities/{city_slug}/roles` - Top roles for a city
- `GET /v1/compare?cityA={slug}&cityB={slug}` - Compare two cities
- `GET /v1/roles` - Get role taxonomy

Query parameters:
- `limit` - Limit results (default varies by endpoint)
- `sort` - Sort order (relevance, count, salary)
- `category` - Filter by category
- `timeframe` - Time range (6m, 12m)

Full API documentation available at http://localhost:8000/v1/docs

## Development Commands

### Backend

```bash
# Run tests
pytest

# Code formatting
black .

# Linting
flake8

# Type checking
mypy .
```

### Frontend

```bash
# Development server
npm run dev

# Production build
npm run build

# Start production server
npm start

# Linting
npm run lint
```

## Relevance Score Formula

The City Job Relevance Score (0-100) is computed per (city, role) using:

- **Volume (40%)** - Job posting count within city
- **Share (30%)** - Percentage of city's total jobs
- **Growth (20%)** - 6-month trend (% change)
- **Salary (10%)** - Median salary rank

Each component is normalized to 0-1 before weighting. See `backend/app/services/aggregation.py` for implementation.

## Environment Variables

### Backend (.env)

```env
DATABASE_URL=postgresql://cityjob:cityjob@localhost:5432/cityjob
REDIS_URL=redis://localhost:6379/0
API_V1_PREFIX=/v1
PROJECT_NAME=CityJob Index API
DEBUG=True
DATA_REFRESH_SCHEDULE=0 2 * * *
```

### Frontend

```env
NEXT_PUBLIC_API_URL=http://localhost:8000
```

## Deployment

### Production Considerations

1. **Database**: Use managed PostgreSQL (AWS RDS, Google Cloud SQL, etc.)
2. **Caching**: Use managed Redis or ElastiCache
3. **API**: Deploy backend with Gunicorn/Uvicorn on a container platform
4. **Frontend**: Deploy on Vercel, Netlify, or any Node.js host
5. **CDN**: Add CloudFlare or similar for API response caching
6. **Monitoring**: Add logging, error tracking (Sentry), and metrics

### Docker Production Build

```bash
docker-compose -f docker-compose.prod.yml up -d
```

## Contributing

1. Create a feature branch
2. Make your changes
3. Run tests and linting
4. Submit a pull request

## License

Proprietary - All rights reserved

## Support

For questions or issues, please open a GitHub issue or contact the development team.
