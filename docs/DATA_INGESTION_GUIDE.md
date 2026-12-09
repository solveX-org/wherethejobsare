# CityJob Data Ingestion Guide

Complete guide for setting up data backfill and scheduled fetches from Adzuna API.

## Overview

CityJob supports three ingestion approaches:

1. **Manual Ingestion** - One-time data fetch for testing or specific cities
2. **Rotating Backfill** - Daily refresh + deep historical backfill (RECOMMENDED)
3. **Scheduled Pipeline** - Automated pipeline using built-in scheduler

---

## Prerequisites

### 1. Adzuna API Credentials

Sign up at https://developer.adzuna.com/ to get your API credentials.

### 2. Configure Environment

Edit `/var/www/city-job/backend/.env`:

```ini
# Adzuna API Credentials
ADZUNA_APP_ID=your_app_id_here
ADZUNA_APP_KEY=your_app_key_here

# Ingestion Settings
ADZUNA_MAX_RESULTS_PER_CITY=500      # Max jobs per city per request
ADZUNA_MAX_DAYS_OLD=7                # How far back to fetch (for daily refresh)
DATA_REFRESH_SCHEDULE=0 2 * * *       # Daily at 2 AM (cron format)
```

### 3. Seed Cities

Before any ingestion, ensure cities are seeded:

```bash
cd /var/www/city-job/backend
source venv/bin/activate
python seed_database.py
deactivate
```

---

## Approach 1: Manual Ingestion (Testing & One-time Use)

Use `run_ingestion.py` for testing or manual data fetches.

### Basic Usage

```bash
cd /var/www/city-job/backend
source venv/bin/activate

# Ingest all cities (uses settings from .env)
python run_ingestion.py

# Ingest specific city
python run_ingestion.py --city london

# Custom parameters
python run_ingestion.py --city manchester --days-ago 30 --max-results 1000

# Initial backfill for all cities (2 years of data)
python run_ingestion.py --days-ago 730 --max-results 2000

deactivate
```

### Options

- `--city SLUG` - Target specific city (e.g., london, manchester)
- `--days-ago N` - Override max days old (default from .env)
- `--max-results N` - Override max results per city (default from .env)

### When to Use

- Testing API connection
- Initial data load for specific cities
- One-time historical backfill
- Debugging ingestion issues

---

## Approach 2: Rotating Backfill (RECOMMENDED for Production)

Use `run_backfill_rotation.py` for efficient daily operations within Adzuna quota limits.

### How It Works

1. **Daily Refresh**: Updates all cities with recent jobs (last 3 days, 50 jobs/city)
2. **Rotating Backfill**: Deep-fetches 1-2 cities per day (2 years, 2000 jobs/city)
3. **State Tracking**: Remembers which city to backfill next (saved in `backfill_state.json`)

This approach:
- Keeps all cities fresh daily
- Gradually backfills historical data for all cities
- Stays within API quota limits
- Complete backfill cycle takes ~30 days (for 30 cities)

### Usage

```bash
cd /var/www/city-job/backend
source venv/bin/activate

# Run with defaults (recommended)
python run_backfill_rotation.py

# Custom settings
python run_backfill_rotation.py \
  --refresh-days 3 \
  --refresh-max 50 \
  --backfill-days 730 \
  --backfill-max 2000 \
  --backfill-count 1
```

### Options

- `--refresh-days N` - Days old for daily refresh (default: 3)
- `--refresh-max N` - Max results per city for refresh (default: 50)
- `--backfill-days N` - Days old for backfill (default: 730 = 2 years)
- `--backfill-max N` - Max results for backfill city (default: 2000)
- `--backfill-count N` - Cities to backfill per run (default: 1)

### Setup Automated Daily Run

#### Option A: Systemd Timer (Recommended)

Create a systemd service and timer for the rotating backfill:

```bash
# Create the service
sudo nano /etc/systemd/system/cityjob-backfill.service
```

Paste:
```ini
[Unit]
Description=CityJob Rotating Backfill
After=network.target

[Service]
Type=oneshot
User=www-data
Group=www-data
WorkingDirectory=/var/www/city-job/backend
Environment="PATH=/var/www/city-job/backend/venv/bin"
ExecStart=/var/www/city-job/backend/venv/bin/python run_backfill_rotation.py
StandardOutput=append:/var/www/city-job/logs/backfill.log
StandardError=append:/var/www/city-job/logs/backfill-error.log
```

Create the timer:
```bash
sudo nano /etc/systemd/system/cityjob-backfill.timer
```

Paste:
```ini
[Unit]
Description=CityJob Daily Backfill Timer
Requires=cityjob-backfill.service

[Timer]
OnCalendar=daily
OnCalendar=02:00
Persistent=true

[Install]
WantedBy=timers.target
```

Enable and start:
```bash
# Enable the timer
sudo systemctl enable cityjob-backfill.timer
sudo systemctl start cityjob-backfill.timer

# Check timer status
sudo systemctl status cityjob-backfill.timer
sudo systemctl list-timers | grep cityjob

# Manually trigger (for testing)
sudo systemctl start cityjob-backfill.service

# View logs
sudo journalctl -u cityjob-backfill.service -f
tail -f /var/www/city-job/logs/backfill.log
```

#### Option B: Cron Job

```bash
crontab -e
```

Add:
```bash
# Run rotating backfill daily at 2 AM
0 2 * * * cd /var/www/city-job/backend && /var/www/city-job/backend/venv/bin/python run_backfill_rotation.py >> /var/www/city-job/logs/backfill.log 2>&1
```

### Monitor Progress

```bash
# View backfill state (which city is next)
cat /var/www/city-job/backend/backfill_state.json

# View logs
tail -f /var/www/city-job/logs/backfill.log

# Check database stats
cd /var/www/city-job/backend
source venv/bin/activate
python -c "
from app.core.database import SessionLocal
from app.models import JobPosting, City
from sqlalchemy import func, desc

db = SessionLocal()
total = db.query(JobPosting).count()
print(f'Total jobs: {total}\n')

# Jobs by city
results = db.query(
    City.name,
    func.count(JobPosting.id).label('count')
).join(JobPosting).group_by(City.name).order_by(desc('count')).all()

print('Jobs by city:')
for city, count in results:
    print(f'  {city}: {count}')
db.close()
"
```

---

## Approach 3: Built-in Scheduler (Alternative)

The backend API includes an internal scheduler that can run the pipeline automatically.

### How It Works

- Starts when the backend API starts
- Runs on schedule defined in `DATA_REFRESH_SCHEDULE` (.env)
- Executes full pipeline: ingestion → normalization → aggregation

### Configure

Edit `.env`:
```ini
# Cron format: minute hour day month day_of_week
DATA_REFRESH_SCHEDULE=0 2 * * *   # Daily at 2 AM
# DATA_REFRESH_SCHEDULE=0 */6 * * * # Every 6 hours
# DATA_REFRESH_SCHEDULE=0 0 * * 0   # Weekly on Sunday
```

### Enable

The scheduler starts automatically with the backend service. No additional setup needed.

### Manual Trigger

```bash
cd /var/www/city-job/backend
source venv/bin/activate
python run_pipeline.py
```

### When to Use

- Simple deployment with automatic scheduling
- Don't need rotating backfill strategy
- Want everything managed by the API service

### Note

The built-in scheduler currently needs the ingestion logic added (see line 59-61 in `scheduler.py`). The **Rotating Backfill** approach is more complete.

---

## Comparison Matrix

| Feature | Manual Ingestion | Rotating Backfill | Built-in Scheduler |
|---------|------------------|-------------------|-------------------|
| Use case | Testing, one-time | Production daily ops | Simple automation |
| Scheduling | Manual | External (cron/systemd) | Internal (APScheduler) |
| Quota efficiency | Manual control | Optimized | Depends on config |
| Historical backfill | Manual | Automatic rotation | Manual setup needed |
| State tracking | No | Yes (backfill_state.json) | No |
| Flexibility | High | High | Medium |
| Recommended for | Development | Production | Simple production |

---

## Recommended Production Setup

### Initial Backfill

```bash
cd /var/www/city-job/backend
source venv/bin/activate

# Option 1: Backfill all cities at once (may hit quota)
python run_ingestion.py --days-ago 730 --max-results 2000

# Option 2: Backfill specific cities over several days
python run_ingestion.py --city london --days-ago 730 --max-results 2000
python run_ingestion.py --city manchester --days-ago 730 --max-results 2000
# ... continue for other cities

# Option 3: Let rotating backfill handle it gradually (recommended)
# Just run the rotating backfill daily, it will handle everything
python run_backfill_rotation.py
```

### Ongoing Maintenance

Set up the rotating backfill systemd timer (see Approach 2 above):

```bash
# Enable daily rotating backfill
sudo systemctl enable cityjob-backfill.timer
sudo systemctl start cityjob-backfill.timer

# Monitor
sudo systemctl status cityjob-backfill.timer
tail -f /var/www/city-job/logs/backfill.log
```

---

## API Quota Management

Adzuna free tier typically allows:
- ~5,000 API calls/month
- ~250 API calls/day (if spread evenly)

### Quota-Efficient Strategy

**Rotating Backfill (Default Settings):**
- Daily refresh: 30 cities × 1 call = 30 calls
- Backfill: 1 city × ~4 calls (for 2000 results @ 50/page) = 4 calls
- **Total: ~34 calls/day**

This stays well within limits and fully backfills all cities in ~30 days.

### Monitor Quota Usage

Check Adzuna API dashboard or track in logs:
```bash
# Count API calls in logs
grep "Fetching from Adzuna" /var/www/city-job/logs/backfill.log | wc -l
```

---

## Troubleshooting

### No Data Ingested

```bash
# Test Adzuna connection
cd /var/www/city-job/backend
source venv/bin/activate
python test_adzuna.py

# Check API credentials
grep ADZUNA .env
```

### Quota Exceeded

```bash
# Reduce frequency or max results
nano /var/www/city-job/backend/.env
# Set: ADZUNA_MAX_RESULTS_PER_CITY=200

# Or adjust backfill settings
python run_backfill_rotation.py --refresh-max 30 --backfill-max 1000
```

### Backfill State Reset

```bash
# View current state
cat /var/www/city-job/backend/backfill_state.json

# Reset to start from first city
echo '{"next_index": 0}' > /var/www/city-job/backend/backfill_state.json
```

### Service Not Running

```bash
# Check timer status
sudo systemctl status cityjob-backfill.timer

# Check logs
sudo journalctl -u cityjob-backfill.service -n 50

# Manually test
cd /var/www/city-job/backend
source venv/bin/activate
python run_backfill_rotation.py
```

---

## Redis Cache Management

### Issue: Cache Showing Stale Data

After ingesting new jobs, the frontend may show old data if Redis caches API responses.

**Solution 1: Auto-Clear (BUILT-IN)**

All ingestion scripts (`run_backfill_rotation.py` and `run_backfill_with_key_rotation.py`) now automatically clear the Redis cache after adding new data. No configuration needed!

**Solution 2: Manual Clear**

```bash
# Clear cache manually if needed
redis-cli FLUSHALL

# Or use the helper script
cd /var/www/city-job/backend
source venv/bin/activate
python clear_cache_after_ingestion.py
```

**Solution 3: Reduce Cache TTL**

Edit `.env` to cache for less time:
```ini
CACHE_TTL=300  # 5 minutes instead of 3600 (1 hour)
```

---

## Advanced: API Key Rotation for Multiple Daily Runs

If you have multiple Adzuna API keys (2-3 keys), you can run ingestion 2-3x daily without hitting quota limits on any single key.

### Setup Key Rotation

1. **Add keys to `.env` file:**

```bash
nano /var/www/city-job/backend/.env
```

Add (keys are auto-detected, numbered 1, 2, 3...):
```ini
# Multiple API keys for rotation
ADZUNA_APP_ID_1=your_first_app_id
ADZUNA_APP_KEY_1=your_first_app_key

ADZUNA_APP_ID_2=your_second_app_id
ADZUNA_APP_KEY_2=your_second_app_key

ADZUNA_APP_ID_3=your_third_app_id
ADZUNA_APP_KEY_3=your_third_app_key
```

2. **Test the rotation script:**

```bash
cd /var/www/city-job/backend
source venv/bin/activate
python run_backfill_with_key_rotation.py

# Should show: "Loaded 3 API key(s) from .env"
# And: "Using API key 1/3: xxxxxxxx..."
```

3. **Create systemd timer for 2x daily runs:**

Service file:
```bash
sudo nano /etc/systemd/system/cityjob-backfill-rotation.service
```

```ini
[Unit]
Description=CityJob Rotating Backfill with Key Rotation
After=network.target

[Service]
Type=oneshot
User=www-data
Group=www-data
WorkingDirectory=/var/www/city-job/backend
Environment="PATH=/var/www/city-job/backend/venv/bin"
ExecStart=/var/www/city-job/backend/venv/bin/python run_backfill_with_key_rotation.py
StandardOutput=append:/var/www/city-job/logs/backfill-rotation.log
StandardError=append:/var/www/city-job/logs/backfill-rotation-error.log
```

Timer file:
```bash
sudo nano /etc/systemd/system/cityjob-backfill-rotation.timer
```

```ini
[Unit]
Description=CityJob Backfill Timer (2x daily)
Requires=cityjob-backfill-rotation.service

[Timer]
OnCalendar=02:00
OnCalendar=14:00
Persistent=true

[Install]
WantedBy=timers.target
```

Enable:
```bash
sudo systemctl daemon-reload
sudo systemctl enable cityjob-backfill-rotation.timer
sudo systemctl start cityjob-backfill-rotation.timer
sudo systemctl list-timers | grep cityjob
```

### How It Works

- Keys loaded from `.env` automatically (no hardcoding!)
- Each run rotates to next key
- State tracked in `backfill_state.json`
- Cache auto-clears after each ingestion

### Benefits with 3 Keys (2x daily)

| Metric | Single Key (1x daily) | 3 Keys (2x daily) |
|--------|----------------------|-------------------|
| Runs/day | 1 | 6 |
| Calls/key/day | ~34 | ~68 |
| Data freshness | 24 hours | 12 hours |
| Backfill time | 30 days | 15 days |
| Redundancy | None | Works if 1-2 fail |

---

## Quick Reference Commands

```bash
# Test Adzuna API
cd /var/www/city-job/backend && source venv/bin/activate && python test_adzuna.py

# Manual ingestion (all cities)
cd /var/www/city-job/backend && source venv/bin/activate && python run_ingestion.py

# Manual ingestion (one city)
cd /var/www/city-job/backend && source venv/bin/activate && python run_ingestion.py --city london

# Run rotating backfill manually
cd /var/www/city-job/backend && source venv/bin/activate && python run_backfill_rotation.py

# Check backfill timer
sudo systemctl status cityjob-backfill.timer

# Trigger backfill manually (with systemd)
sudo systemctl start cityjob-backfill.service

# View backfill logs
tail -f /var/www/city-job/logs/backfill.log

# Check database stats
cd /var/www/city-job/backend && source venv/bin/activate && python -c "from app.core.database import SessionLocal; from app.models import JobPosting; db = SessionLocal(); print(f'Total jobs: {db.query(JobPosting).count()}'); db.close()"

# View backfill state
cat /var/www/city-job/backend/backfill_state.json
```

---

## Next Steps

1. Configure Adzuna API credentials in `.env`
2. Seed cities: `python seed_database.py`
3. Test connection: `python test_adzuna.py`
4. Initial backfill: `python run_ingestion.py --days-ago 730 --max-results 2000`
5. Set up rotating backfill timer (systemd or cron)
6. Monitor logs and adjust settings as needed

Your CityJob data ingestion is now ready for production!
