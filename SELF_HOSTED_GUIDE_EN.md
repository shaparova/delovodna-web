# Delovodna System - Self-Hosted Deployment Guide (English)

> **Complete step-by-step guide for deploying Delovodna on your own server (DigitalOcean)**

---

## 📋 Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Phase 1: Preparation](#phase-1-preparation)
3. [Phase 2: Create DigitalOcean Droplet](#phase-2-create-digitalocean-droplet)
4. [Phase 3: Install Software & Dependencies](#phase-3-install-software--dependencies)
5. [Phase 4: Database Setup & Migration](#phase-4-database-setup--migration)
6. [Phase 5: Deploy Application](#phase-5-deploy-application)
7. [Phase 6: SSL Certificate & Domain Setup](#phase-6-ssl-certificate--domain-setup)
8. [Phase 7: Frontend Integration](#phase-7-frontend-integration)
9. [Phase 8: Automatic Backups](#phase-8-automatic-backups)
10. [Phase 9: Monitoring & Maintenance](#phase-9-monitoring--maintenance)

---

## 🏗️ Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│                   Your Own Server                       │
│              (DigitalOcean Droplet)                     │
│                                                         │
│  ┌────────────────────────────────────────────────┐   │
│  │  Nginx (Reverse Proxy)                          │   │
│  │  Port 443 (HTTPS) → Port 3000 (Node.js)        │   │
│  │  - SSL Certificates (Let's Encrypt)             │   │
│  │  - Domain routing                                │   │
│  └────────────────────────────────────────────────┘   │
│                         ↓                              │
│  ┌────────────────────────────────────────────────┐   │
│  │  Node.js Express Server                        │   │
│  │  - API endpoints                               │   │
│  │  - Database queries                            │   │
│  │  - File upload handling                        │   │
│  │  - Running on Port 3000                        │   │
│  │  - Managed by PM2 (auto-restart)               │   │
│  └────────────────────────────────────────────────┘   │
│                         ↓                              │
│  ┌────────────────────────────────────────────────┐   │
│  │  PostgreSQL Database                           │   │
│  │  - All documents stored here                   │   │
│  │  - Regular backups (pg_dump + cron)            │   │
│  │  - Running on Port 5432                        │   │
│  └────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────┘
                         ↑
                    Your Domain
                (yourdomain.com)
```

---

## 💰 Cost Breakdown

| Component | Cost | Notes |
|-----------|------|-------|
| **DigitalOcean Droplet** | $5/month | 1 vCPU, 512 MB RAM, 20 GB SSD |
| **Domain** | $10-15/year | Namecheap or similar |
| **Backups** (optional) | $1/month | Automated Droplet snapshots |
| **Total** | **~$6-7/month** | Much cheaper than Supabase growth |

---

## 🚀 Phase 1: Preparation

### Step 1.1: Export Data from Supabase

Log in to your Supabase dashboard and export all data:

```bash
# Using Supabase CLI (if installed)
supabase db pull

# OR: Use the SQL Editor to export manually
# 1. Go to SQL Editor
# 2. Write: SELECT * FROM documents;
# 3. Click "Copy" to get JSON format
```

**Better approach - Export as SQL backup:**

```bash
# In Supabase Settings → Database → Backups
# Download the backup file (.sql)
# This will be used to restore on your server
```

### Step 1.2: Get Your Supabase Connection Details

Go to **Supabase Settings → Database → Connection String** and note:

```
postgresql://[user]:[password]@[host]:[port]/[database]?sslmode=require
```

You'll need:
- `USER` (default: postgres)
- `PASSWORD` 
- `HOST` (db.xxxxx.supabase.co)
- `DATABASE` (postgres)
- `PORT` (5432)

### Step 1.3: Register on DigitalOcean

1. Visit [DigitalOcean.com](https://www.digitalocean.com)
2. Sign up with email/GitHub
3. Add payment method
4. Get **$5 free credit** (use promo code if available)
5. Generate SSH keys (or use password)

---

## 💻 Phase 2: Create DigitalOcean Droplet

### Step 2.1: Create New Droplet

1. **Dashboard → Droplets → Create Droplet**
2. **Choose Image:**
   - Ubuntu 22.04 LTS (Recommended)
3. **Choose Plan:**
   - Basic $5/month (1 vCPU, 512 MB RAM, 20 GB SSD) ✅
   - CPU: Regular (Shared)
4. **Choose Datacenter:**
   - Frankfurt (closest to EU)
   - Or your preferred region
5. **Authentication:**
   - SSH Key (Recommended)
   - If no key: set password
6. **Hostname:** `delovodna-app`
7. **Click "Create Droplet"**

### Step 2.2: Wait for Droplet to Boot

Takes ~1-2 minutes. You'll get an email with IP address.

**Note your IP:** `123.45.67.89` (example)

### Step 2.3: Connect via SSH

```bash
# From your computer's terminal (macOS/Linux)
ssh root@123.45.67.89

# Windows: Use PuTTY or WSL
# In PuTTY: Host = 123.45.67.89, Port = 22, SSH protocol
```

**If using password:**
```bash
# First login will ask to change password
# Set a strong password
```

---

## ⚙️ Phase 3: Install Software & Dependencies

Connected to your Droplet via SSH, run all commands below:

### Step 3.1: Update System

```bash
apt update && apt upgrade -y
apt install -y curl wget git nano htop
```

### Step 3.2: Install Node.js (LTS)

```bash
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
apt install -y nodejs

# Verify installation
node --version    # v18.x.x
npm --version     # 9.x.x
```

### Step 3.3: Install PostgreSQL

```bash
apt install -y postgresql postgresql-contrib

# Start PostgreSQL service
systemctl start postgresql
systemctl enable postgresql  # auto-start on reboot

# Verify
sudo -u postgres psql --version
```

### Step 3.4: Install Nginx (Reverse Proxy)

```bash
apt install -y nginx

# Start Nginx
systemctl start nginx
systemctl enable nginx

# Verify
nginx -v
```

### Step 3.5: Install PM2 (Process Manager)

```bash
npm install -g pm2

# Start PM2 daemon
pm2 start --name "delovodna" /root/app/server.js

# Monitor status
pm2 status

# Save PM2 to auto-start on reboot
pm2 startup
pm2 save
```

### Step 3.6: Install SSL Certbot

```bash
apt install -y certbot python3-certbot-nginx

# Verify
certbot --version
```

---

## 📦 Phase 4: Database Setup & Migration

### Step 4.1: Create PostgreSQL Database & User

```bash
# Switch to postgres user
sudo -u postgres psql

# Inside psql shell:
CREATE USER delovodna WITH PASSWORD 'your_strong_password_here';
CREATE DATABASE delovodna OWNER delovodna;
GRANT ALL PRIVILEGES ON DATABASE delovodna TO delovodna;
\q
```

### Step 4.2: Import Data from Supabase

**Option A: Using SQL Backup File**

If you have the .sql backup from Supabase:

```bash
# Upload the backup file to your server
scp /path/to/backup.sql root@123.45.67.89:/tmp/

# Then restore it
sudo -u postgres psql -d delovodna -f /tmp/backup.sql

# Verify tables were created
sudo -u postgres psql -d delovodna -c "\dt"
```

**Option B: Using pg_dump from Supabase**

```bash
# Export from Supabase
pg_dump --host=db.xxxxx.supabase.co \
        --username=postgres \
        --password \
        --dbname=postgres > supabase_backup.sql

# Transfer to your server
scp supabase_backup.sql root@123.45.67.89:/tmp/

# Restore
sudo -u postgres psql -d delovodna -f /tmp/supabase_backup.sql
```

### Step 4.3: Verify Database

```bash
# Connect to your new database
sudo -u postgres psql -d delovodna

# Check tables
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public';

# Check document count
SELECT COUNT(*) FROM documents;

# Exit
\q
```

---

## 🌐 Phase 5: Deploy Application

### Step 5.1: Clone Application Repository

```bash
# Create app directory
mkdir -p /root/app
cd /root/app

# Clone your Delovodna repo (adjust URL)
git clone https://github.com/yourusername/delovodna-web.git .

# Or if no git: upload files manually using SCP/SFTP
```

### Step 5.2: Install Node.js Dependencies

```bash
cd /root/app
npm install
```

### Step 5.3: Create Server.js (Node.js Express Backend)

Create `/root/app/server.js`:

```javascript
const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

// Database connection
const pool = new Pool({
  user: 'delovodna',
  password: process.env.DB_PASSWORD,
  host: 'localhost',
  port: 5432,
  database: 'delovodna'
});

// API: Get all documents
app.get('/api/documents', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM documents ORDER BY created_at DESC'
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

// API: Get single document
app.get('/api/documents/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      'SELECT * FROM documents WHERE id = $1',
      [id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Document not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Database error' });
  }
});

// API: Create document
app.post('/api/documents', async (req, res) => {
  try {
    const { title, content, type } = req.body;
    const result = await pool.query(
      'INSERT INTO documents (title, content, type, created_at) VALUES ($1, $2, $3, NOW()) RETURNING *',
      [title, content, type]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create document' });
  }
});

// API: Update document
app.put('/api/documents/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { title, content } = req.body;
    const result = await pool.query(
      'UPDATE documents SET title = $1, content = $2, updated_at = NOW() WHERE id = $3 RETURNING *',
      [title, content, id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update document' });
  }
});

// API: Delete document
app.delete('/api/documents/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM documents WHERE id = $1', [id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete document' });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'OK' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
```

### Step 5.4: Create .env File

```bash
cat > /root/app/.env << EOF
DB_PASSWORD=your_strong_password_here
PORT=3000
NODE_ENV=production
EOF

chmod 600 /root/app/.env
```

### Step 5.5: Start Application with PM2

```bash
cd /root/app

# Start the app
pm2 start server.js --name delovodna

# Check status
pm2 status

# View logs
pm2 logs delovodna

# Save configuration
pm2 save
pm2 startup
```

**Verify server is running:**
```bash
curl http://localhost:3000/health
# Should return: {"status":"OK"}
```

---

## 🔐 Phase 6: SSL Certificate & Domain Setup

### Step 6.1: Point Your Domain

1. Buy domain on Namecheap, GoDaddy, or similar
2. Go to DNS settings
3. Add **A Record:**
   ```
   Type: A
   Name: @
   Value: 123.45.67.89 (your Droplet IP)
   TTL: 3600
   ```
4. Wait 5-15 minutes for DNS to propagate

**Verify DNS:**
```bash
nslookup yourdomain.com
# Should show your Droplet IP
```

### Step 6.2: Get SSL Certificate with Certbot

```bash
# Request certificate (replace yourdomain.com with your actual domain)
certbot certonly --standalone \
  -d yourdomain.com \
  -d www.yourdomain.com \
  --agree-tos \
  --non-interactive \
  -m your-email@example.com

# Certificates saved to /etc/letsencrypt/live/yourdomain.com/
```

### Step 6.3: Configure Nginx as Reverse Proxy

Create `/etc/nginx/sites-available/delovodna`:

```nginx
upstream backend {
    server localhost:3000;
}

server {
    listen 80;
    server_name yourdomain.com www.yourdomain.com;
    
    # Redirect HTTP to HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name yourdomain.com www.yourdomain.com;

    # SSL Certificates
    ssl_certificate /etc/letsencrypt/live/yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/yourdomain.com/privkey.pem;
    
    # Security settings
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;

    # Logging
    access_log /var/log/nginx/delovodna_access.log;
    error_log /var/log/nginx/delovodna_error.log;

    # Proxy to Node.js
    location / {
        proxy_pass http://backend;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    # Static files (if needed)
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

**Enable the configuration:**
```bash
ln -s /etc/nginx/sites-available/delovodna /etc/nginx/sites-enabled/

# Remove default configuration
rm /etc/nginx/sites-enabled/default

# Test Nginx config
nginx -t

# Restart Nginx
systemctl restart nginx
```

**Test SSL:**
```bash
# Visit https://yourdomain.com in browser
# Or use curl:
curl -I https://yourdomain.com
# Should show 200 and SSL certificate info
```

---

## 📱 Phase 7: Frontend Integration

### Step 7.1: Update Frontend API URLs

In your `document-management-app.js` (or main app file):

**Replace all Supabase API calls:**

```javascript
// OLD (Supabase):
const response = await supabase.from('documents').select('*');

// NEW (Your Server):
const response = await fetch('https://yourdomain.com/api/documents');
const data = await response.json();
```

**Example: Fetch all documents**

```javascript
async function getDocuments() {
  try {
    const response = await fetch('https://yourdomain.com/api/documents');
    if (!response.ok) throw new Error('Failed to fetch');
    const documents = await response.json();
    console.log('Documents:', documents);
    return documents;
  } catch (error) {
    console.error('Error:', error);
  }
}
```

**Example: Create document**

```javascript
async function createDocument(title, content, type) {
  try {
    const response = await fetch('https://yourdomain.com/api/documents', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, content, type })
    });
    if (!response.ok) throw new Error('Failed to create');
    const newDoc = await response.json();
    console.log('Created:', newDoc);
    return newDoc;
  } catch (error) {
    console.error('Error:', error);
  }
}
```

### Step 7.2: Deploy Frontend to Netlify

1. Push updated code to GitHub
2. Go to [Netlify.com](https://www.netlify.com)
3. **Connect GitHub repository**
4. **Build settings:**
   - Build command: `npm run build`
   - Publish directory: `dist`
5. **Deploy**

The frontend now communicates with your self-hosted backend! ✅

---

## 🔄 Phase 8: Automatic Backups

### Step 8.1: Create Backup Script

Create `/root/backups/backup.sh`:

```bash
#!/bin/bash

BACKUP_DIR="/root/backups"
DB_NAME="delovodna"
DB_USER="delovodna"
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="$BACKUP_DIR/delovodna_$DATE.sql"

# Create backup
sudo -u postgres pg_dump -U $DB_USER $DB_NAME > $BACKUP_FILE

# Compress
gzip $BACKUP_FILE

# Keep only last 7 days
find $BACKUP_DIR -name "delovodna_*.sql.gz" -mtime +7 -delete

echo "Backup completed: $BACKUP_FILE.gz"
```

**Set permissions:**
```bash
mkdir -p /root/backups
chmod +x /root/backups/backup.sh
```

### Step 8.2: Schedule with Cron

```bash
# Edit crontab
crontab -e

# Add this line (daily backup at 2 AM):
0 2 * * * /root/backups/backup.sh >> /var/log/backup.log 2>&1
```

**Verify cron job:**
```bash
crontab -l  # Should show your backup job

# Test immediately
bash /root/backups/backup.sh

# Check backups created
ls -lh /root/backups/
```

### Step 8.3: Renew SSL Certificate Automatically

```bash
# Certbot auto-renewal runs with cron:
# /etc/cron.d/certbot (should already exist)

# Test renewal
certbot renew --dry-run

# If successful, Certbot will auto-renew 30 days before expiry
```

---

## 📊 Phase 9: Monitoring & Maintenance

### Step 9.1: Check System Resources

```bash
# CPU & Memory
htop

# Disk usage
df -h

# Network status
netstat -tuln

# Nginx status
systemctl status nginx

# PostgreSQL status
systemctl status postgresql

# Node.js app status
pm2 status
```

### Step 9.2: View Logs

```bash
# Application logs
pm2 logs delovodna --lines 50

# Nginx access logs
tail -f /var/log/nginx/delovodna_access.log

# Nginx error logs
tail -f /var/log/nginx/delovodna_error.log

# System logs
journalctl -u nginx -n 50
journalctl -u postgresql -n 50
```

### Step 9.3: Update System (Monthly)

```bash
# Update all packages
apt update && apt upgrade -y

# Reboot if needed
reboot

# After reboot, verify services started:
pm2 status
systemctl status nginx
systemctl status postgresql
```

### Step 9.4: Monitor Uptime

Use free monitoring services:

**Option 1: UptimeRobot**
1. Visit [UptimeRobot.com](https://uptimerobot.com)
2. Add monitor: https://yourdomain.com/health
3. Get alerts if site goes down

**Option 2: Check via SSH**
```bash
# Simple health check
curl -s https://yourdomain.com/health | grep -q "OK" && echo "✅ OK" || echo "❌ DOWN"
```

---

## ✅ Deployment Checklist

### Before Going Live

- [ ] DigitalOcean Droplet created and running
- [ ] Domain registered and DNS pointing to Droplet IP
- [ ] PostgreSQL database created with data imported
- [ ] Node.js server running (PM2 status shows "online")
- [ ] Nginx reverse proxy configured
- [ ] SSL certificate installed and working (https://)
- [ ] Frontend updated with new API URLs
- [ ] Frontend deployed to Netlify
- [ ] Database backups configured and tested
- [ ] PM2 configured for auto-start on reboot

### After Going Live

- [ ] Test all CRUD operations (Create, Read, Update, Delete)
- [ ] Check SSL certificate validity
- [ ] Monitor logs for errors
- [ ] Test backup restoration on test database
- [ ] Set up UptimeRobot monitoring
- [ ] Document admin credentials securely
- [ ] Monthly system updates scheduled

---

## 🆘 Troubleshooting

### "Connection refused" on port 3000

```bash
# Check if Node.js is running
pm2 status

# If not running, restart
pm2 restart delovodna

# Check logs for errors
pm2 logs delovodna
```

### "Cannot GET /api/documents"

```bash
# Check Nginx is forwarding correctly
curl http://localhost:3000/api/documents

# Check Nginx logs
tail -f /var/log/nginx/delovodna_error.log

# Restart Nginx
systemctl restart nginx
```

### Database connection error

```bash
# Check PostgreSQL is running
systemctl status postgresql

# Test connection
psql -U delovodna -d delovodna -h localhost

# Check .env file
cat /root/app/.env
```

### SSL Certificate issues

```bash
# Check certificate validity
certbot certificates

# Renew manually
certbot renew --force-renewal

# Check Nginx config
nginx -t
systemctl restart nginx
```

### High disk usage

```bash
# Check disk space
df -h

# Find large files
du -sh /* | sort -h

# Clear old backups
rm /root/backups/delovodna_*.sql.gz

# Clean npm cache
npm cache clean --force
```

---

## 📞 Support & Resources

### Useful Commands

```bash
# PM2 Process Manager
pm2 status                 # Check all processes
pm2 logs delovodna        # View app logs
pm2 restart delovodna     # Restart app
pm2 stop delovodna        # Stop app
pm2 delete delovodna      # Remove from PM2

# PostgreSQL
psql -U delovodna -d delovodna     # Connect to DB
\dt                                 # List tables
\q                                  # Exit psql
pg_dump -U delovodna delovodna > backup.sql  # Manual backup

# Nginx
nginx -t                   # Test config
systemctl restart nginx   # Restart
systemctl status nginx    # Check status

# SSL/Certbot
certbot certificates      # List certs
certbot renew            # Renew all certs
```

### Documentation Links

- [DigitalOcean Tutorials](https://www.digitalocean.com/community/tutorials)
- [Node.js Docs](https://nodejs.org/docs/)
- [PostgreSQL Docs](https://www.postgresql.org/docs/)
- [Nginx Docs](https://nginx.org/en/docs/)
- [Let's Encrypt](https://letsencrypt.org/)
- [PM2 Documentation](https://pm2.keymetrics.io/docs/usage/pm2-doc-single-page/)

### Emergency Contact

If your server goes down:

1. SSH into the Droplet
2. Check services: `pm2 status`
3. View logs: `pm2 logs`
4. Restart: `pm2 restart delovodna`
5. Check Nginx: `systemctl status nginx`

---

## 🎉 Success!

Your Delovodna system is now **fully self-hosted** and **production-ready**!

### What You've Achieved

✅ Full control over your infrastructure  
✅ Lower costs than Supabase ($6/month vs $25+)  
✅ No dependency on third-party services  
✅ Automatic backups and monitoring  
✅ SSL/HTTPS security included  
✅ Unlimited data (only pay for server resources)  

**Happy documenting!** 🎊

---

*Last updated: 2024 | Guide version: 1.0 | For Delovodna v1.0*
