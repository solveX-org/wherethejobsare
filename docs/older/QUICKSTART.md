# CityJob Index - Quick Start Guide

This guide will get you up and running with CityJob Index in under 5 minutes.

## Prerequisites

- Docker and Docker Compose installed
- 8GB+ RAM available
- Ports 3000, 5432, 6379, and 8000 available

## Setup Steps

### 1. Start All Services

```bash
docker-compose up -d
```

This starts PostgreSQL, Redis, the Backend API, and the Frontend.

### 2. Initialize the Database

```bash
# Run database migrations
docker-compose exec backend alembic upgrade head

# Seed initial data (cities and roles)
docker-compose exec backend python seed_database.py
```

### 3. Access the Application

- **Frontend**: http://localhost:3000
- **API**: http://localhost:8000
- **API Docs**: http://localhost:8000/v1/docs

## What's Next?

### You need job data!

The application is now running, but you won't see any data on the dashboards yet because there are no job postings in the database.

**To populate with job data:**

1. **Option A: Manual Sample Data**
   - Connect to the database and insert sample job postings into the `job_postings` table
   - Make sure to use cities from the seeded list (london, manchester, etc.)
   - Set `category` to "Uncategorized" so the normalizer will process them

2. **Option B: Implement Job Source Integration**
   - Add API keys for job posting providers in `backend/.env`
   - Implement the ingestion logic in `backend/app/services/ingestion.py`
   - See the TODO comments in that file for guidance

3. **Run the Data Pipeline**
   ```bash
   docker-compose exec backend python -c "
   from app.services.scheduler import pipeline_scheduler
   import asyncio
   asyncio.run(pipeline_scheduler.run_now())
   "
   ```

   This will:
   - Ingest jobs from sources (if configured)
   - Normalize job titles and cities
   - Compute relevance scores and metrics
   - Generate time series data

### Development Workflow

**Backend changes:**
```bash
# View logs
docker-compose logs -f backend

# Restart after code changes
docker-compose restart backend
```

**Frontend changes:**
```bash
# View logs
docker-compose logs -f frontend

# Changes auto-reload (no restart needed)
```

**Database changes:**
```bash
# Create migration
docker-compose exec backend alembic revision --autogenerate -m "description"

# Apply migration
docker-compose exec backend alembic upgrade head
```

## Troubleshooting

### Ports already in use
```bash
# Check what's using the ports
lsof -i :3000
lsof -i :8000
lsof -i :5432
lsof -i :6379

# Stop conflicting services or change ports in docker-compose.yml
```

### Database connection errors
```bash
# Check if PostgreSQL is healthy
docker-compose ps postgres

# View PostgreSQL logs
docker-compose logs postgres

# Restart PostgreSQL
docker-compose restart postgres
```

### API not responding
```bash
# Check backend logs for errors
docker-compose logs backend

# Restart backend
docker-compose restart backend
```

### Frontend not loading
```bash
# Check if backend is running
curl http://localhost:8000/health

# Check frontend logs
docker-compose logs frontend

# Rebuild frontend
docker-compose up -d --build frontend
```

## Stopping the Application

```bash
# Stop all services
docker-compose down

# Stop and remove volumes (warning: deletes all data)
docker-compose down -v
```

## Next Steps

1. **Add job data** (see "You need job data!" section above)
2. **Configure job sources** in `backend/.env`
3. **Customize role taxonomy** by editing `backend/app/services/seed.py`
4. **Review the full README.md** for detailed documentation
5. **Check CLAUDE.md** for architecture details

## Need Help?

- Full documentation: `README.md`
- Architecture guide: `CLAUDE.md`
- API documentation: http://localhost:8000/v1/docs (when running)
- Check Docker logs: `docker-compose logs [service-name]`
