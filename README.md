# WhereTheJobsAre

An open-source UK job-market dashboard. See which cities have the most vacancies, what roles pay, and where hiring is growing, built from live job adverts.

## What it shows

- **Cities:** active jobs, median advertised salary and top category for each tracked city.
- **City reports:** role distribution, hiring trend, salary distribution and a ranked table of roles.
- **Role reports:** where a role is most in demand, with pay and 6-month growth by city.
- **Compare:** up to five cities side by side.
- **Methodology:** how every number is calculated. See `/methodology` in the app.

## How it works

1. **Ingest** job adverts from the [Adzuna API](https://developer.adzuna.com/).
2. **Normalise** job titles into roles and locations into cities, and drop duplicates.
3. **Aggregate** vacancies, median salary, 6-month growth and a relevance score per city and role.
4. **Serve** the pre-computed metrics through a FastAPI backend to a Next.js frontend.

Figures are based on advertised jobs and are indicative, not official statistics.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 14 (App Router), TypeScript, Tailwind CSS, Recharts |
| Backend | FastAPI, SQLAlchemy, Alembic, APScheduler |
| Data | PostgreSQL (SQLite for local dev), optional Redis cache |
| Source | Adzuna Jobs API |

## Quick start (frontend only, against the public API)

```bash
cd frontend
npm install
cp .env.example .env.local   # then set NEXT_PUBLIC_API_URL
npm run dev
```

Open http://localhost:3000. If your browser blocks the API with a CORS error, set `DEV_API_TARGET` to the API origin and `NEXT_PUBLIC_API_URL=/api-proxy` in `.env.local`. `next.config.js` then proxies requests in development.

## Run the full stack locally

You need free Adzuna credentials from https://developer.adzuna.com/.

```bash
# Backend
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env          # add ADZUNA_APP_ID and ADZUNA_APP_KEY
alembic upgrade head
python seed_database.py       # cities and role taxonomy
python run_ingestion.py       # fetch jobs from Adzuna
python run_pipeline.py        # normalise and aggregate
python main.py                # API on http://localhost:8000

# Frontend (second terminal)
cd frontend
npm install
cp .env.example .env.local    # NEXT_PUBLIC_API_URL=http://localhost:8000
npm run dev
```

Or with Docker: `docker-compose up -d`, then `docker-compose exec backend alembic upgrade head`.

## Project layout

```
backend/    FastAPI app, models, ingestion and aggregation services, Alembic migrations
frontend/   Next.js app (src/app pages, src/components, src/lib API client)
docs/       Development, deployment and data-ingestion guides
```

## More documentation

- [Development guide](docs/DEVELOPMENT.md)
- [Data ingestion guide](docs/DATA_INGESTION_GUIDE.md)
- [Deployment guide](docs/DEPLOYMENT.md)

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Never commit `.env` files or API keys.

## License

[MIT](LICENSE). Job data is provided by Adzuna under their terms of use; check them before redistributing data.
