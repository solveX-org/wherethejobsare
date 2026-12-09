# CityJob Index - Development Instructions

Complete guide for setting up and running the CityJob Index project locally.

## Table of Contents
1. [Prerequisites](#prerequisites)
2. [Initial Setup](#initial-setup)
3. [Database Setup](#database-setup)
4. [Running the Application](#running-the-application)
5. [Data Ingestion](#data-ingestion)
6. [Development Workflow](#development-workflow)
7. [Troubleshooting](#troubleshooting)

---

## Prerequisites

### Required Software
- **Python 3.12+**
- **Node.js 18+** and npm
- **PostgreSQL 16+**
- **Redis 7+**
- **Docker & Docker Compose** (optional but recommended)

### API Keys
You need an Adzuna API key to fetch job data:

1. Go to [https://developer.adzuna.com/](https://developer.adzuna.com/)
2. Sign up for a free account
3. Create an application to get your `app_id` and `app_key`

---

## Initial Setup

### Option 1: Using Docker (Recommended)

Docker automatically sets up PostgreSQL, Redis, Backend, and Frontend.

```bash
# 1. Clone and navigate to project
cd /path/to/cityjob

# 2. Configure environment variables
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local

# 3. Edit backend/.env and add your Adzuna credentials
nano backend/.env
# Update these lines:
# ADZUNA_APP_ID=your_actual_app_id
# ADZUNA_APP_KEY=your_actual_app_key

# 4. Start all services
docker-compose up -d

# 5. Wait for services to be healthy (check with)
docker-compose ps

# 6. Initialize database (first time only)
docker-compose exec backend alembic upgrade head

# 7. Seed initial data (cities and roles)
docker-compose exec backend python seed_database.py
```

**Access Points:**
- Frontend: http://localhost:3000
- Backend API: http://localhost:8000
- API Docs: http://localhost:8000/v1/docs

### Option 2: Local Development (Without Docker)

#### Backend Setup

```bash
# 1. Navigate to backend directory
cd backend

# 2. Create and activate virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# 3. Install dependencies
pip install -r requirements.txt

# 4. Configure environment
cp .env.example .env
nano .env  # Edit and add your Adzuna credentials

# 5. Make sure PostgreSQL is running
# Default connection: postgresql://cityjob:cityjob@localhost:5432/cityjob

# 6. Create database
psql -U postgres -c "CREATE DATABASE cityjob;"
psql -U postgres -c "CREATE USER cityjob WITH PASSWORD 'cityjob';"
psql -U postgres -c "GRANT ALL PRIVILEGES ON DATABASE cityjob TO cityjob;"

# 7. Run migrations
alembic upgrade head

# 8. Seed initial data
python seed_database.py

# 9. Start the backend server
python main.py
```

#### Frontend Setup

```bash
# 1. Open new terminal and navigate to frontend
cd frontend

# 2. Install dependencies
npm install

# 3. Configure environment
cp .env.example .env.local
nano .env.local  # Update if needed (default should work)

# 4. Start development server
npm run dev
```

**Access Points:**
- Frontend: http://localhost:3000
- Backend API: http://localhost:8000
- API Docs: http://localhost:8000/v1/docs

---

## Database Setup

### Initial Database Schema

The database includes these main tables:
- `cities` - 10 UK cities (London, Manchester, Birmingham, Leeds, Bristol, Cardiff, Edinburgh, Glasgow, Nottingham, Sheffield)
- `roles` - Normalized role taxonomy with categories
- `job_postings` - Raw and normalized job data
- `city_metrics` - Pre-computed city KPIs
- `city_role_metrics` - Relevance scores per city-role combination
- `city_timeseries` - Weekly job volume trends

### Viewing Database Content

```bash
# Using Docker
docker-compose exec postgres psql -U cityjob -d cityjob

# Local PostgreSQL
psql -U cityjob -d cityjob

# Sample queries:
# View all cities
SELECT * FROM cities;

# Count jobs by source
SELECT source, COUNT(*) FROM job_postings GROUP BY source;

# View recent jobs
SELECT title_raw, city, company, posted_date
FROM job_postings
ORDER BY posted_date DESC
LIMIT 10;
```

---

## Data Ingestion

### Running Job Ingestion from Adzuna

#### Test the API Connection First

```bash
# Navigate to backend directory
cd backend
source venv/bin/activate  # If not using Docker

# Run the test script
python test_adzuna.py
```

**Expected Output:**
```
============================================================
Testing Adzuna API Integration
============================================================

[OK] App ID configured: your_app_id...
[OK] App Key configured: your_app_key...

============================================================
Test 1: Fetching jobs for London
============================================================

[OK] API call successful!
  Total jobs available: 78526
  Jobs returned: 5

Sample jobs:
  1. Senior Developer
     Company: Tech Corp
     Location: London, UK
     Salary: £50,000 - £70,000
...
```

#### Run Full Ingestion

```bash
# Ingest jobs for ALL cities (recommended first run)
python run_ingestion.py

# OR ingest for a specific city
python run_ingestion.py --city london
python run_ingestion.py --city manchester

# Using Docker
docker-compose exec backend python run_ingestion.py
```

**Ingestion Settings** (in `backend/.env`):
```bash
ADZUNA_MAX_RESULTS_PER_CITY=2000  # Max jobs per city
ADZUNA_MAX_DAYS_OLD=30             # Jobs from last 30 days
```

**What Happens During Ingestion:**
1. Connects to Adzuna API with your credentials
2. Fetches jobs for each city (up to 2000 per city)
3. Deduplicates based on (source + job_id)
4. Saves to `job_postings` table
5. Reports statistics

**Expected Results:**
- London: ~2000 jobs (78k+ available)
- Manchester: ~2000 jobs (11k+ available)
- Birmingham: ~2000 jobs (9k+ available)
- Cardiff: ~1900 jobs (all available)
- Total: ~19,000-20,000 jobs

#### Schedule Automatic Ingestion

The pipeline can run automatically on a schedule defined in `DATA_REFRESH_SCHEDULE`:

```bash
# Default: Daily at 2 AM
DATA_REFRESH_SCHEDULE=0 2 * * *

# Run every 6 hours
DATA_REFRESH_SCHEDULE=0 */6 * * *
```

The scheduler starts automatically when the backend runs.

#### Clear Old Data

```bash
# Clear all jobs
python clear_jobs.py --yes

# Clear jobs from specific source
python clear_jobs.py --source sample_data

# Interactive (asks for confirmation)
python clear_jobs.py
```

---

## Development Workflow

### Backend Development

#### File Structure
```
backend/
├── app/
│   ├── api/v1/          # API endpoints
│   ├── core/            # Config, database, cache
│   ├── models/          # SQLAlchemy models
│   ├── schemas/         # Pydantic schemas
│   └── services/        # Business logic
│       ├── adzuna_client.py      # Adzuna API client
│       ├── ingestion.py          # Job ingestion service
│       ├── normalization.py      # Title/location normalization
│       ├── aggregation.py        # Metrics computation
│       └── scheduler.py          # Automated pipeline
├── alembic/             # Database migrations
├── main.py              # FastAPI app entry
├── run_ingestion.py     # Manual ingestion script
└── test_adzuna.py       # API test script
```

#### Making Database Changes

```bash
# 1. Modify models in app/models/
nano app/models/job_posting.py

# 2. Generate migration
alembic revision --autogenerate -m "Add new field to job_postings"

# 3. Review the migration file
nano alembic/versions/xxxx_add_new_field.py

# 4. Apply migration
alembic upgrade head

# 5. Rollback if needed
alembic downgrade -1
```

#### Adding New API Endpoints

```bash
# 1. Add endpoint to app/api/v1/
nano app/api/v1/jobs.py

# 2. Register in main.py if needed
nano main.py

# 3. Test the endpoint
curl http://localhost:8000/v1/jobs
```

#### Running Tests

```bash
pytest                    # Run all tests
pytest -v                 # Verbose output
pytest --cov              # With coverage report
```

#### Code Quality

```bash
# Format code
black .

# Lint code
flake8

# Type checking
mypy .
```

### Frontend Development

#### File Structure
```
frontend/
├── src/
│   ├── app/                  # Next.js pages
│   │   ├── page.tsx          # Landing page
│   │   ├── city/[slug]/      # City dashboard
│   │   └── compare/          # City comparison
│   ├── lib/
│   │   └── api.ts            # API client
│   └── types/                # TypeScript types
├── public/                   # Static assets
└── package.json
```

#### Development Commands

```bash
npm run dev          # Start dev server
npm run build        # Build for production
npm run start        # Start production server
npm run lint         # Run ESLint
```

#### Making UI Changes

1. Edit components in `src/app/`
2. Changes auto-reload in browser
3. Check console for errors
4. Test API connectivity at http://localhost:8000/v1/docs

---

## API Endpoints

### Current Endpoints (V1)

#### Cities
```bash
# List all cities
GET /v1/cities

# Get city details
GET /v1/cities/{slug}

# Get city roles with relevance scores
GET /v1/cities/{slug}/roles?limit=20&category=Tech
```

#### Roles
```bash
# List all roles
GET /v1/roles

# Get role details
GET /v1/roles/{id}
```

#### Comparison
```bash
# Compare two cities
GET /v1/compare?cityA=london&cityB=manchester&filter=role
```

### Testing API Endpoints

```bash
# Using curl
curl http://localhost:8000/v1/cities

# Using httpie
http http://localhost:8000/v1/cities

# Interactive docs (recommended)
# Open: http://localhost:8000/v1/docs
```

---

## Troubleshooting

### Common Issues

#### 1. Database Connection Error
```
sqlalchemy.exc.OperationalError: could not connect to server
```

**Solution:**
```bash
# Check PostgreSQL is running
pg_isready

# Restart PostgreSQL
# macOS: brew services restart postgresql
# Linux: sudo systemctl restart postgresql
# Docker: docker-compose restart postgres

# Verify DATABASE_URL in .env
cat backend/.env | grep DATABASE_URL
```

#### 2. Adzuna API Errors
```
HTTP Request: GET https://api.adzuna.com/... "HTTP/1.1 401 Unauthorized"
```

**Solution:**
```bash
# Verify your credentials
cat backend/.env | grep ADZUNA

# Test connection
python backend/test_adzuna.py

# Check your account at https://developer.adzuna.com/
```

#### 3. Redis Connection Error
```
redis.exceptions.ConnectionError: Error 61 connecting to localhost:6379
```

**Solution:**
```bash
# Check Redis is running
redis-cli ping

# Start Redis
# macOS: brew services start redis
# Linux: sudo systemctl start redis
# Docker: docker-compose restart redis
```

#### 4. Frontend Can't Reach Backend
```
Error: Network Error fetching from http://localhost:8000
```

**Solution:**
```bash
# 1. Check backend is running
curl http://localhost:8000/v1/cities

# 2. Check CORS settings in backend/.env
BACKEND_CORS_ORIGINS=["http://localhost:3000"]

# 3. Check frontend API URL in frontend/.env.local
NEXT_PUBLIC_API_URL=http://localhost:8000
```

#### 5. No Jobs in Database After Ingestion
```
Total jobs ingested: 0
```

**Solution:**
```bash
# 1. Check API credentials are correct
python backend/test_adzuna.py

# 2. Check cities exist in database
psql -U cityjob -d cityjob -c "SELECT * FROM cities;"

# 3. Run seed if cities missing
python backend/seed_database.py

# 4. Try single city ingestion
python backend/run_ingestion.py --city london
```

#### 6. Port Already in Use
```
ERROR: for cityjob-backend  Cannot start service backend:
Bind for 0.0.0.0:8000 failed: port is already allocated
```

**Solution:**
```bash
# Find process using the port
lsof -i :8000  # macOS/Linux
netstat -ano | findstr :8000  # Windows

# Kill the process
kill -9 <PID>

# Or change port in docker-compose.yml
ports:
  - "8001:8000"  # Use 8001 instead
```

### Logs and Debugging

#### View Logs

```bash
# Docker logs
docker-compose logs -f backend    # Backend logs
docker-compose logs -f frontend   # Frontend logs
docker-compose logs -f postgres   # Database logs

# Local development
# Backend logs appear in terminal where you ran `python main.py`
# Frontend logs appear in terminal where you ran `npm run dev`
```

#### Enable Debug Mode

```bash
# In backend/.env
DEBUG=True

# In code (app/core/config.py)
# Add logging configuration:
import logging
logging.basicConfig(level=logging.DEBUG)
```

---

## Current State of the Project

### What's Working
- ✅ Adzuna API integration (19,927 jobs ingested)
- ✅ Database schema and models
- ✅ Job ingestion with deduplication
- ✅ Backend API structure
- ✅ Frontend scaffolding
- ✅ 10 UK cities configured

### Known Issues
1. **City names showing as "UK"** instead of specific cities (London, Manchester, etc.)
   - Issue in: `backend/app/services/adzuna_client.py:transform_to_standard_format()`
   - Fix: Better parsing of Adzuna location data

### Next Steps (In Priority Order)

#### 1. Fix City Name Extraction (Critical)
**File:** `backend/app/services/adzuna_client.py`

The issue is in the `transform_to_standard_format` method. Currently:
```python
city = location_area[0] if location_area else ""
```

This gets the first area, but it's often "UK" instead of the city name. Need to:
- Extract city from `location.display_name` or other Adzuna fields
- Map to canonical city slugs

**Priority:** HIGH (blocks meaningful city dashboards)

#### 2. Implement Normalization Service
**File:** `backend/app/services/normalization.py`

Need to:
- Normalize job titles (e.g., "Sr Software Eng" → "Senior Software Engineer")
- Map titles to role categories
- Clean and standardize location data

**Priority:** HIGH

#### 3. Implement Aggregation Service
**File:** `backend/app/services/aggregation.py`

Compute:
- City-level KPIs (total jobs, top categories)
- City-role relevance scores (0-100)
- Time series data (weekly trends)
- Salary statistics

**Priority:** HIGH

#### 4. Complete API Endpoints
**Files:** `backend/app/api/v1/*.py`

Implement:
- GET /v1/cities/{slug} with actual metrics
- GET /v1/cities/{slug}/roles with relevance scores
- GET /v1/compare with side-by-side data

**Priority:** MEDIUM

#### 5. Build Frontend UI
**Files:** `frontend/src/app/**/*.tsx`

Build pages:
- Landing page with city selector
- City dashboard with charts
- City comparison view

**Priority:** MEDIUM

#### 6. Add Tests
Write tests for:
- API endpoints
- Data ingestion
- Normalization logic
- Aggregation calculations

**Priority:** LOW

---

## Quick Reference Commands

### Backend
```bash
# Start backend
cd backend && source venv/bin/activate && python main.py

# Run ingestion
python run_ingestion.py

# Test Adzuna
python test_adzuna.py

# Clear jobs
python clear_jobs.py --yes

# Database migration
alembic upgrade head

# Seed data
python seed_database.py
```

### Frontend
```bash
# Start frontend
cd frontend && npm run dev

# Build for production
npm run build && npm start

# Lint
npm run lint
```

### Docker
```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Restart service
docker-compose restart backend

# Stop all
docker-compose down

# Execute command in container
docker-compose exec backend python run_ingestion.py
```

### Database
```bash
# Connect to database
psql -U cityjob -d cityjob

# Useful queries
SELECT COUNT(*) FROM job_postings;
SELECT city, COUNT(*) FROM job_postings GROUP BY city;
SELECT * FROM cities;
```

---

## Additional Resources

- **Adzuna API Docs:** https://developer.adzuna.com/docs/search
- **FastAPI Docs:** https://fastapi.tiangolo.com/
- **Next.js Docs:** https://nextjs.org/docs
- **SQLAlchemy Docs:** https://docs.sqlalchemy.org/
- **Alembic Docs:** https://alembic.sqlalchemy.org/

---

## Getting Help

If you encounter issues not covered here:

1. Check the logs (see [Logs and Debugging](#logs-and-debugging))
2. Review the [Troubleshooting](#troubleshooting) section
3. Check the API documentation at http://localhost:8000/v1/docs
4. Review the project's CLAUDE.md for architecture details

---

**Last Updated:** January 29, 2026
**Version:** 1.0.0
