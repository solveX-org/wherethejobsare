Local Development Setup (No Docker)

  1. Install Dependencies (macOS)

  # Install PostgreSQL
  brew install postgresql@16
  brew services start postgresql@16

  # Install Redis
  brew install redis
  brew services start redis

  # Verify they're running
  psql --version
  redis-cli ping  # Should return PONG

  2. Set Up Database

  # Create database and user
  psql postgres

  # In psql:
  CREATE USER cityjob WITH PASSWORD 'cityjob';
  CREATE DATABASE cityjob OWNER cityjob;
  GRANT ALL PRIVILEGES ON DATABASE cityjob TO cityjob;
  \q

  3. Backend Setup

  cd backend

  # Create virtual environment
  python3 -m venv venv
  source venv/bin/activate  # You'll need to run this every time

  # Install dependencies
  pip install -r requirements.txt

  # Create .env file
  cp .env.example .env

  Edit backend/.env:
  DATABASE_URL=postgresql://cityjob:cityjob@localhost:5432/cityjob
  REDIS_URL=redis://localhost:6379/0
  API_V1_PREFIX=/v1
  PROJECT_NAME=CityJob Index API
  DEBUG=True
  DATA_REFRESH_SCHEDULE=0 2 * * *
  BACKEND_CORS_ORIGINS=["http://localhost:3000"]

  # Create the initial migration from your models
  alembic revision --autogenerate -m "Initial tables"
  
  # Run migrations
  alembic upgrade head

  # Seed initial data
  python seed_database.py

  # Start the backend
  python main.py

  Backend will run at http://localhost:8000

  4. Frontend Setup

  Open a NEW terminal (keep backend running):

  cd frontend

  # Install dependencies
  npm install

  # Create .env.local file
  echo "NEXT_PUBLIC_API_URL=http://localhost:8000" > .env.local

  # Start the frontend
  npm run dev

  Frontend will run at http://localhost:3000

  5. Daily Workflow

  Terminal 1 - Backend:
  cd backend
  source venv/bin/activate
  python main.py

  Terminal 2 - Frontend:
  cd frontend
  npm run dev

  That's it! Both services will auto-reload on code changes.

  Stopping Services

  # Stop backend: Ctrl+C in terminal 1
  # Stop frontend: Ctrl+C in terminal 2

  # Stop PostgreSQL and Redis (when done for the day)
  brew services stop postgresql@16
  brew services stop redis

  Troubleshooting

  PostgreSQL Connection Issues

  # Check if PostgreSQL is running
  brew services list

  # Restart PostgreSQL
  brew services restart postgresql@16

  # Check connection
  psql -U cityjob -d cityjob -h localhost

  Redis Connection Issues

  # Check if Redis is running
  redis-cli ping

  # Restart Redis
  brew services restart redis

  Port Already in Use

  # Check what's using port 8000
  lsof -i :8000

  # Kill the process
  kill -9 <PID>

  # Or change the port in main.py:
  # uvicorn.run("main:app", host="0.0.0.0", port=8001, reload=settings.DEBUG)
