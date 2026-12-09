# Quick Setup Guide (SQLite Mode)

This guide gets you running in under 5 minutes using SQLite (no PostgreSQL or Redis needed).

## Prerequisites

- Python 3.12+
- Node.js 18+
- Adzuna API credentials ([get them here](https://developer.adzuna.com/))

## Backend Setup (2 minutes)

```bash
# 1. Navigate to backend
cd ~/city-job/backend

# 2. Create virtual environment
python3 -m venv venv
source venv/bin/activate

# 3. Install dependencies
pip install -r requirements.txt

# 4. Configure environment (already set to SQLite)
# Your .env file is already configured with:
# DATABASE_TYPE=sqlite
# DATABASE_URL=sqlite:///./cityjob.db
# REDIS_ENABLED=false

# Just verify your Adzuna credentials are set:
grep ADZUNA .env

# 5. Initialize database (creates cityjob.db file)
alembic upgrade head

# 6. Seed initial data (10 UK cities)
python seed_database.py

# 7. Start backend server
python main.py
```

Backend will run at: **http://localhost:8000**
API docs at: **http://localhost:8000/v1/docs**

## Frontend Setup (1 minute)

Open a new terminal:

```bash
# 1. Navigate to frontend
cd ~/city-job/frontend

# 2. Install dependencies (if not done)
npm install

# 3. Configure environment
cp .env.example .env.local

# Update port to 3001 if 3000 is taken
nano .env.local
# Set: NEXT_PUBLIC_API_URL=http://localhost:8000

# 4. Start frontend
npm run dev -- -p 3001
```

Frontend will run at: **http://localhost:3001**

## Ingest Job Data (1 minute)

In the backend terminal:

```bash
# Test Adzuna connection first
python test_adzuna.py

# If test passes, run full ingestion
python run_ingestion.py
```

This will fetch ~20,000 jobs from Adzuna for all 10 UK cities.

## That's It!

Your application is now running with:
- ✅ SQLite database (file: `backend/cityjob.db`)
- ✅ No PostgreSQL needed
- ✅ No Redis needed
- ✅ Real job data from Adzuna

## Switching to PostgreSQL Later

If you want to switch to PostgreSQL in production, just update `.env`:

```bash
DATABASE_TYPE=postgresql
DATABASE_URL=postgresql://cityjob:cityjob@localhost:5432/cityjob
```

Then create the PostgreSQL database and run migrations again.

## Enabling Redis Later

If you want to add caching for better performance:

```bash
# Install Redis
sudo apt-get install redis-server

# Update .env
REDIS_ENABLED=true

# Restart backend
python main.py
```

## Troubleshooting

**Database file location**: The SQLite file is created at `backend/cityjob.db`

**Clear and restart**:
```bash
rm cityjob.db
alembic upgrade head
python seed_database.py
python run_ingestion.py
```

**Check if backend is running**:
```bash
curl http://localhost:8000/v1/cities
```

**Check logs**: Backend logs appear in the terminal where you ran `python main.py`
