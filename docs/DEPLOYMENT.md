# CityJob Deployment Guide (Ubuntu with systemd + nginx)

Complete production deployment guide for running CityJob on Ubuntu server using systemd and nginx.

## Quick Overview

This setup uses:
- **SQLite** for database (no PostgreSQL needed)
- **systemd** for process management (lightweight, built into Ubuntu)
- **nginx** for reverse proxy and SSL/HTTPS
- **Let's Encrypt** for free SSL certificates
- **No Redis** (optional caching disabled)
- **No Docker** (native deployment)

## Table of Contents

1. [Initial Setup](#step-1-initial-setup)
2. [Ingest Job Data](#step-2-ingest-job-data)
3. [Create systemd Services](#step-3-create-systemd-services)
4. [Install and Configure nginx](#step-4-install-and-configure-nginx)
5. [SSL/HTTPS Setup](#step-5-ssl-https-setup)
6. [Managing Services](#managing-services)
7. [Troubleshooting](#troubleshooting)

---

## Step 1: Initial Setup (5 minutes)

### Backend Setup

```bash
# Navigate to project
cd /var/www/city-job

# Backend setup
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt

# Verify .env is configured for SQLite
cat .env | grep DATABASE_TYPE
# Should show: DATABASE_TYPE=sqlite

# Initialize database
alembic upgrade head

# Seed cities
python seed_database.py

# Test backend starts
python main.py
# Press Ctrl+C to stop after confirming it starts

# Deactivate venv
deactivate
```

### Frontend Setup

```bash
# Frontend setup
cd /var/www/city-job/frontend
npm install

# Configure environment for production
cp .env.example .env.local

# Edit .env.local
nano .env.local
```

Update with your domain (or use localhost for now):
```env
NEXT_PUBLIC_API_URL=http://localhost:8000
```

```bash
# Build for production
npm run build

# Test frontend starts
npm start -- -p 3001
# Press Ctrl+C to stop after confirming it starts
```

---

## Step 2: Ingest Job Data (2 minutes)

```bash
cd /var/www/city-job/backend
source venv/bin/activate

# Test Adzuna connection
python test_adzuna.py

# Run full ingestion (~20,000 jobs)
python run_ingestion.py

# Verify data
python -c "
from app.core.database import SessionLocal
from app.models import JobPosting
db = SessionLocal()
count = db.query(JobPosting).count()
print(f'Total jobs: {count}')
db.close()
"

deactivate
```

---

## Step 3: Create systemd Services

### Create Logs Directory

```bash
mkdir -p /var/www/city-job/logs
```

### Backend Service

```bash
sudo nano /etc/systemd/system/cityjob-backend.service
```

Paste this content:

```ini
[Unit]
Description=CityJob Backend API
After=network.target

[Service]
Type=simple
User=www-data
Group=www-data
WorkingDirectory=/var/www/city-job/backend
Environment="PATH=/var/www/city-job/backend/venv/bin"
ExecStart=/var/www/city-job/backend/venv/bin/python main.py
Restart=always
RestartSec=10

# Logging
StandardOutput=append:/var/www/city-job/logs/backend.log
StandardError=append:/var/www/city-job/logs/backend-error.log

[Install]
WantedBy=multi-user.target
```

### Frontend Service

```bash
sudo nano /etc/systemd/system/cityjob-frontend.service
```

Paste this content:

```ini
[Unit]
Description=CityJob Frontend
After=network.target cityjob-backend.service

[Service]
Type=simple
User=www-data
Group=www-data
WorkingDirectory=/var/www/city-job/frontend
Environment="PATH=/usr/local/bin:/usr/bin:/bin"
Environment="NODE_ENV=production"
Environment="PORT=3001"
ExecStart=/usr/bin/npm start -- -p 3001
Restart=always
RestartSec=10

# Logging
StandardOutput=append:/var/www/city-job/logs/frontend.log
StandardError=append:/var/www/city-job/logs/frontend-error.log

[Install]
WantedBy=multi-user.target
```

**Note**: Find your Node.js path with:
```bash
which node
which npm
```

### Enable and Start Services

```bash
# Reload systemd
sudo systemctl daemon-reload

# Enable services to start on boot
sudo systemctl enable cityjob-backend
sudo systemctl enable cityjob-frontend

# Start services
sudo systemctl start cityjob-backend
sudo systemctl start cityjob-frontend

# Check status
sudo systemctl status cityjob-backend
sudo systemctl status cityjob-frontend
```

### Verify Services Are Running

```bash
# Check backend
curl http://localhost:8000/v1/cities

# Check frontend
curl http://localhost:3001
```

---

## Step 4: Install and Configure nginx

### Install nginx

```bash
# Update package list
sudo apt-get update

# Install nginx
sudo apt-get install -y nginx

# Start and enable nginx
sudo systemctl start nginx
sudo systemctl enable nginx

# Check nginx status
sudo systemctl status nginx
```

### Configure nginx

#### Option A: Production Setup (with domain name)

**Prerequisites**:
- You have a domain name (e.g., `cityjob.yourdomain.com`)
- DNS A record points to your server IP

```bash
# Create nginx configuration
sudo nano /etc/nginx/sites-available/cityjob
```

Paste this content (replace `cityjob.yourdomain.com` with your domain):

```nginx
# Backend API
server {
    listen 80;
    server_name api.cityjob.solvexng.com;

    # Logs
    access_log /var/log/nginx/cityjob-api-access.log;
    error_log /var/log/nginx/cityjob-api-error.log;

    # Proxy to backend
    location / {
        proxy_pass http://localhost:8000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;

        # Timeouts
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }
}

# Frontend
server {
    listen 80;
    server_name cityjob.solvexng.com;

    # Logs
    access_log /var/log/nginx/cityjob-frontend-access.log;
    error_log /var/log/nginx/cityjob-frontend-error.log;

    # Proxy to Next.js frontend
    location / {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

#### Option B: Simple Setup (IP address only, no domain)

```bash
# Create nginx configuration
sudo nano /etc/nginx/sites-available/cityjob
```

Paste this content:

```nginx
# Main site - serves frontend
server {
    listen 80 default_server;
    server_name _;

    # Logs
    access_log /var/log/nginx/cityjob-access.log;
    error_log /var/log/nginx/cityjob-error.log;

    # API endpoint
    location /v1/ {
        proxy_pass http://localhost:8000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # CORS headers (if needed)
        add_header 'Access-Control-Allow-Origin' '*' always;
        add_header 'Access-Control-Allow-Methods' 'GET, POST, OPTIONS' always;
        add_header 'Access-Control-Allow-Headers' 'DNT,User-Agent,X-Requested-With,If-Modified-Since,Cache-Control,Content-Type,Range' always;
    }

    # API docs
    location /docs {
        proxy_pass http://localhost:8000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Frontend
    location / {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

### Enable nginx Configuration

```bash
# Remove default nginx site
sudo rm /etc/nginx/sites-enabled/default

# Enable cityjob configuration
sudo ln -s /etc/nginx/sites-available/cityjob /etc/nginx/sites-enabled/

# Test nginx configuration
sudo nginx -t

# If test passes, reload nginx
sudo systemctl reload nginx
```

### Update Frontend Environment

If using Option B (IP-only setup), update frontend to use relative API URL:

```bash
nano /var/www/city-job/frontend/.env.local
```

Change to:
```env
NEXT_PUBLIC_API_URL=http://your-server-ip
```

Then rebuild and restart frontend:
```bash
cd /var/www/city-job/frontend
npm run build
sudo systemctl restart cityjob-frontend
```

### Test nginx Setup

```bash
# Check nginx is running
sudo systemctl status nginx

# Test backend through nginx
curl http://localhost/v1/cities
# or
curl http://your-server-ip/v1/cities

# Test frontend through nginx
curl http://localhost
# or
curl http://your-server-ip
```

---

## Step 5: SSL/HTTPS Setup (Let's Encrypt)

**Only for Option A (with domain name)**

### Install Certbot

```bash
# Install certbot and nginx plugin
sudo apt-get update
sudo apt-get install -y certbot python3-certbot-nginx
```

### Obtain SSL Certificates

```bash
# Get certificates for both domains
sudo certbot --nginx -d cityjob.solvexng.com -d api.cityjob.solvexng.com

# Follow the prompts:
# 1. Enter email address
# 2. Agree to terms
# 3. Choose whether to redirect HTTP to HTTPS (recommended: yes)
```

Certbot will automatically:
- Obtain SSL certificates
- Modify your nginx configuration
- Set up auto-renewal

### Verify SSL Setup

```bash
# Test certificate renewal
sudo certbot renew --dry-run

# Check certificate status
sudo certbot certificates
```

### Update Frontend for HTTPS

```bash
nano /var/www/city-job/frontend/.env.local
```

Change to HTTPS:
```env
NEXT_PUBLIC_API_URL=https://api.cityjob.yourdomain.com
```

Rebuild and restart:
```bash
cd /var/www/city-job/frontend
npm run build
sudo systemctl restart cityjob-frontend
```

### Test HTTPS

Visit in browser:
- Frontend: https://cityjob.yourdomain.com
- API Docs: https://api.cityjob.yourdomain.com/v1/docs

---

## Managing Services

### Service Commands

```bash
# Start services
sudo systemctl start cityjob-backend
sudo systemctl start cityjob-frontend
sudo systemctl start nginx

# Stop services
sudo systemctl stop cityjob-backend
sudo systemctl stop cityjob-frontend
sudo systemctl stop nginx

# Restart services
sudo systemctl restart cityjob-backend
sudo systemctl restart cityjob-frontend
sudo systemctl restart nginx

# Check status
sudo systemctl status cityjob-backend
sudo systemctl status cityjob-frontend
sudo systemctl status nginx

# View logs (live)
sudo journalctl -u cityjob-backend -f
sudo journalctl -u cityjob-frontend -f

# View recent logs
sudo journalctl -u cityjob-backend -n 50
sudo journalctl -u cityjob-frontend -n 50
```

### nginx Commands

```bash
# Test configuration
sudo nginx -t

# Reload configuration (no downtime)
sudo systemctl reload nginx

# Restart nginx
sudo systemctl restart nginx

# View nginx logs
sudo tail -f /var/log/nginx/cityjob-access.log
sudo tail -f /var/log/nginx/cityjob-error.log
```

---

## Updating the Application

```bash
# 1. Stop services
sudo systemctl stop cityjob-frontend
sudo systemctl stop cityjob-backend

# 2. Pull latest changes
cd /var/www/city-job
git pull

# 3. Update backend
cd backend
source venv/bin/activate
pip install -r requirements.txt
alembic upgrade head  # Run any new migrations
deactivate

# 4. Update frontend
cd ../frontend
npm install
npm run build

# 5. Start services
sudo systemctl start cityjob-backend
sudo systemctl start cityjob-frontend

# 6. Check everything is working
sudo systemctl status cityjob-backend cityjob-frontend
curl http://localhost/v1/cities
```

---

## Firewall Configuration

```bash
# Allow HTTP and HTTPS through firewall
sudo ufw allow 'Nginx Full'

# Or manually:
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp

# Check firewall status
sudo ufw status

# Enable firewall if not enabled
sudo ufw enable
```

---

## Running Scheduled Ingestion

### Option 1: Built-in Scheduler (Recommended)

The backend runs a scheduler automatically.

```bash
# Check schedule in .env (default: daily at 2 AM)
grep DATA_REFRESH_SCHEDULE /var/www/city-job/backend/.env

# Change schedule if needed
nano /var/www/city-job/backend/.env
# Example: Every 6 hours
# DATA_REFRESH_SCHEDULE=0 */6 * * *

# Restart backend to apply
sudo systemctl restart cityjob-backend
```

### Option 2: Cron Job

```bash
# Edit crontab
crontab -e

# Add this line to run ingestion daily at 2 AM
0 2 * * * cd /var/www/city-job/backend && /var/www/city-job/backend/venv/bin/python run_ingestion.py >> /var/www/city-job/logs/ingestion.log 2>&1
```

---

## Database Management

### Backup Database

```bash
# Manual backup
cp /var/www/city-job/backend/cityjob.db /var/www/city-job/backend/cityjob.db.backup-$(date +%Y%m%d)

# Automated daily backup (cron)
crontab -e
# Add:
0 3 * * * cp /var/www/city-job/backend/cityjob.db /var/www/city-job/backend/cityjob.db.backup-$(date +\%Y\%m\%d)
```

### View Database Stats

```bash
cd /var/www/city-job/backend
source venv/bin/activate
python -c "
from app.core.database import SessionLocal
from sqlalchemy import text
db = SessionLocal()
result = db.execute(text('SELECT COUNT(*) FROM job_postings')).scalar()
cities = db.execute(text('SELECT city, COUNT(*) FROM job_postings GROUP BY city')).fetchall()
print(f'Total jobs: {result}')
print('Jobs by city:')
for city, count in cities:
    print(f'  {city}: {count}')
db.close()
"
deactivate
```

### Reset Database

```bash
# CAUTION: This deletes all data
cd /var/www/city-job/backend
source venv/bin/activate
rm cityjob.db
alembic upgrade head
python seed_database.py
python run_ingestion.py
deactivate
sudo systemctl restart cityjob-backend
```

---

## Troubleshooting

### Service Won't Start

```bash
# Check detailed status
sudo systemctl status cityjob-backend -l
sudo systemctl status cityjob-frontend -l

# Check logs
sudo journalctl -u cityjob-backend -n 100 --no-pager
sudo journalctl -u cityjob-frontend -n 100 --no-pager

# Check if ports are in use
sudo lsof -i :8000
sudo lsof -i :3001
sudo lsof -i :80
```

### nginx Won't Start

```bash
# Test configuration
sudo nginx -t

# Check nginx status
sudo systemctl status nginx

# Check nginx error log
sudo tail -f /var/log/nginx/error.log

# Check if port 80/443 is in use
sudo lsof -i :80
sudo lsof -i :443
```

### 502 Bad Gateway

This means nginx can't reach the backend/frontend services.

```bash
# Check if backend is running
sudo systemctl status cityjob-backend
curl http://localhost:8000/v1/cities

# Check if frontend is running
sudo systemctl status cityjob-frontend
curl http://localhost:3001

# Check nginx logs
sudo tail -f /var/log/nginx/cityjob-error.log

# Restart services
sudo systemctl restart cityjob-backend
sudo systemctl restart cityjob-frontend
sudo systemctl restart nginx
```

### SSL Certificate Issues

```bash
# Check certificate status
sudo certbot certificates

# Renew certificates manually
sudo certbot renew

# Check nginx SSL configuration
sudo nginx -t

# View certbot logs
sudo tail -f /var/log/letsencrypt/letsencrypt.log
```

### Frontend Can't Reach Backend

```bash
# Check NEXT_PUBLIC_API_URL in frontend
cat /var/www/city-job/frontend/.env.local

# Check CORS settings in backend
grep BACKEND_CORS_ORIGINS /var/www/city-job/backend/.env

# Should include your frontend domain
# Example: BACKEND_CORS_ORIGINS=["https://cityjob.yourdomain.com"]

# Update and restart
nano /var/www/city-job/backend/.env
sudo systemctl restart cityjob-backend
```

### Database Locked Error

```bash
# SQLite can have concurrency issues
# Check for zombie processes
ps aux | grep python

# Kill stuck processes
sudo systemctl restart cityjob-backend

# If problem persists, consider PostgreSQL
```

---

## Performance Optimization

### Enable Redis Caching

```bash
# Install Redis
sudo apt-get update
sudo apt-get install -y redis-server

# Start and enable Redis
sudo systemctl start redis-server
sudo systemctl enable redis-server

# Update .env
nano /var/www/city-job/backend/.env
# Change: REDIS_ENABLED=true

# Restart backend
sudo systemctl restart cityjob-backend
```

### nginx Caching

Add to your nginx configuration:

```nginx
# Add to http block in /etc/nginx/nginx.conf
proxy_cache_path /var/cache/nginx levels=1:2 keys_zone=cityjob_cache:10m max_size=100m inactive=60m;

# Add to location blocks in /etc/nginx/sites-available/cityjob
location /v1/ {
    proxy_cache cityjob_cache;
    proxy_cache_valid 200 5m;
    proxy_cache_key "$scheme$request_method$host$request_uri";
    add_header X-Cache-Status $upstream_cache_status;

    # ... rest of proxy settings
}
```

```bash
# Create cache directory
sudo mkdir -p /var/cache/nginx
sudo chown www-data:www-data /var/cache/nginx

# Test and reload
sudo nginx -t
sudo systemctl reload nginx
```

### Switch to PostgreSQL

For production with high concurrency:

```bash
# Install PostgreSQL and dependencies
sudo apt-get update
sudo apt-get install -y postgresql postgresql-contrib

# Install Python PostgreSQL adapter
cd /var/www/city-job/backend
source venv/bin/activate
pip install psycopg2-binary
deactivate

# Create database and user with proper permissions
sudo -u postgres psql << EOF
CREATE DATABASE cityjob;
CREATE USER cityjob WITH PASSWORD 'cityjob';
GRANT ALL PRIVILEGES ON DATABASE cityjob TO cityjob;
ALTER DATABASE cityjob OWNER TO cityjob;
EOF

# Grant schema permissions (required for PostgreSQL 15+)
sudo -u postgres psql -d cityjob << EOF
GRANT USAGE, CREATE ON SCHEMA public TO cityjob;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO cityjob;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO cityjob;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL PRIVILEGES ON TABLES TO cityjob;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL PRIVILEGES ON SEQUENCES TO cityjob;
ALTER SCHEMA public OWNER TO cityjob;
EOF

# Backup SQLite data first (if migrating from SQLite)
cp /var/www/city-job/backend/cityjob.db /var/www/city-job/backend/cityjob.db.backup

# Update .env
nano /var/www/city-job/backend/.env
# Change these lines:
# DATABASE_TYPE=postgresql
# DATABASE_URL=postgresql://cityjob:cityjob@localhost:5432/cityjob

# Regenerate migrations for PostgreSQL
cd /var/www/city-job/backend
source venv/bin/activate

# Backup old SQLite migrations
mv alembic/versions alembic/versions.sqlite-backup
mkdir alembic/versions

# Generate fresh PostgreSQL-compatible migrations
alembic revision --autogenerate -m "Initial PostgreSQL migration"

# Apply migrations
alembic upgrade head

# Seed cities and run ingestion
python seed_database.py
python run_ingestion.py
deactivate

# Restart backend
sudo systemctl restart cityjob-backend
```

**Note:** The migration regeneration step is crucial because SQLite and PostgreSQL use different SQL syntax (e.g., `datetime('now')` vs `CURRENT_TIMESTAMP`). Always regenerate migrations when switching database types.

---

## Monitoring

### Log Rotation

Prevent logs from growing too large:

```bash
# Create logrotate config
sudo nano /etc/logrotate.d/cityjob
```

Paste:
```
/var/www/city-job/logs/*.log {
    daily
    rotate 7
    compress
    delaycompress
    notifempty
    missingok
    copytruncate
}

/var/log/nginx/cityjob*.log {
    daily
    rotate 14
    compress
    delaycompress
    notifempty
    missingok
    sharedscripts
    postrotate
        systemctl reload nginx > /dev/null 2>&1
    endscript
}
```

### Health Check Script

Create a simple health check:

```bash
nano /var/www/city-job/healthcheck.sh
```

Paste:
```bash
#!/bin/bash

echo "=== CityJob Health Check ==="
echo ""

# Check services
echo "Services:"
systemctl is-active cityjob-backend && echo "  ✓ Backend running" || echo "  ✗ Backend stopped"
systemctl is-active cityjob-frontend && echo "  ✓ Frontend running" || echo "  ✗ Frontend stopped"
systemctl is-active nginx && echo "  ✓ nginx running" || echo "  ✗ nginx stopped"

# Check endpoints
echo ""
echo "Endpoints:"
curl -s http://localhost:8000/v1/cities > /dev/null && echo "  ✓ Backend API responding" || echo "  ✗ Backend API not responding"
curl -s http://localhost:3001 > /dev/null && echo "  ✓ Frontend responding" || echo "  ✗ Frontend not responding"

# Check database
echo ""
echo "Database:"
cd /var/www/city-job/backend
source venv/bin/activate 2>/dev/null
JOB_COUNT=$(python -c "
from app.core.database import SessionLocal
from app.models import JobPosting
db = SessionLocal()
count = db.query(JobPosting).count()
print(count)
db.close()
" 2>/dev/null)
echo "  Jobs in database: $JOB_COUNT"
deactivate 2>/dev/null

# Check disk space
echo ""
echo "Disk usage:"
df -h / | tail -1 | awk '{print "  "$1" - "$5" used ("$3"/"$2")"}'

echo ""
echo "==========================="
```

Make it executable:
```bash
chmod +x /var/www/city-job/healthcheck.sh

# Run it
/var/www/city-job/healthcheck.sh
```

---

## System Requirements

For ~20,000 jobs:
- **RAM**: 1GB minimum, 2GB recommended with nginx
- **Disk**: 5GB minimum (includes dependencies, logs, certs)
- **CPU**: 1 core sufficient
- **Bandwidth**: Minimal (<1GB/month for typical usage)

Storage breakdown:
- SQLite database: ~50-100MB
- Dependencies: ~2GB
- Logs: ~100MB/month
- nginx cache: ~100MB (optional)

---

## Security Checklist

```bash
# 1. Secure environment files
chmod 600 /var/www/city-job/backend/.env
chmod 600 /var/www/city-job/frontend/.env.local

# 2. Enable firewall
sudo ufw enable
sudo ufw allow 'Nginx Full'
sudo ufw allow OpenSSH

# 3. Keep system updated
sudo apt-get update
sudo apt-get upgrade

# 4. Disable root login (if SSH access)
sudo nano /etc/ssh/sshd_config
# Set: PermitRootLogin no
sudo systemctl restart ssh

# 5. Set up fail2ban (optional)
sudo apt-get install -y fail2ban
sudo systemctl enable fail2ban
sudo systemctl start fail2ban

# 6. Regular backups
# See "Database Management" section above
```

---

## Production Checklist

Before going live:

- [ ] Domain name configured and DNS pointing to server
- [ ] SSL certificates installed and working
- [ ] Firewall enabled and configured
- [ ] Services set to start on boot
- [ ] Database backup cron job configured
- [ ] Log rotation configured
- [ ] Ingestion scheduler configured
- [ ] Health check script running
- [ ] Environment variables secured (chmod 600)
- [ ] Test all endpoints working
- [ ] Monitor logs for errors
- [ ] Update frontend API URL to production domain
- [ ] Test from external network

---

## Quick Commands Reference

```bash
# Service status
sudo systemctl status cityjob-backend cityjob-frontend nginx

# Restart everything
sudo systemctl restart cityjob-backend cityjob-frontend nginx

# View logs
tail -f /var/www/city-job/logs/*.log
sudo tail -f /var/log/nginx/cityjob-*.log

# Health check
/var/www/city-job/healthcheck.sh

# Database stats
cd /var/www/city-job/backend && source venv/bin/activate && python -c "from app.core.database import SessionLocal; from app.models import JobPosting; db = SessionLocal(); print(f'Jobs: {db.query(JobPosting).count()}'); db.close()"

# Test API
curl http://localhost/v1/cities

# Update application
cd /var/www/city-job && git pull && sudo systemctl restart cityjob-backend cityjob-frontend
```

---

**Your production deployment is now complete!**

Access your application:
- With domain: https://cityjob.yourdomain.com
- With IP: http://your-server-ip

API documentation:
- With domain: https://api.cityjob.yourdomain.com/v1/docs
- With IP: http://your-server-ip/v1/docs
