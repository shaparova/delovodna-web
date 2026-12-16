# 🖥️ GUIDE: Преместване На DigitalOcean Собствен Сървър

## 📌 Преглед

Този guide ти показва как да преместиш Деловодната система от **Supabase облак** на **собствен DigitalOcean сървър** с:
- PostgreSQL база данни
- Node.js Backend API
- Frontend код
- SSL Сертификати (безплатни)
- Automatic Backups

**Време:** 1-2 часа  
**Цена:** $5-10/месец на DigitalOcean  
**Трудност:** Средна

---

## 🎯 ЧЕ ПРАВИМ ТУК?

```
ПРЕДИ (Supabase облак):
┌──────────────────┐
│   Netlify CDN    │
│   (Frontend)     │
└────────┬─────────┘
         │
┌────────▼──────────┐
│  Supabase облак   │
│  (Database)       │
└──────────────────┘

СЛЕД (Собствен сървър):
┌──────────────────┐
│   Netlify CDN    │
│   (Frontend)     │
└────────┬─────────┘
         │
┌────────▼──────────────────────────┐
│  ТВЪ DigitalOcean VPS ($5/месец)  │
│  ┌────────────────────────────────┤
│  │ Node.js Express API            │
│  ├────────────────────────────────┤
│  │ PostgreSQL Database (локално)  │
│  └────────────────────────────────┘
```

---

## 📋 ФАЗА 1: ПОДГОТОВКА

### **1.1 Регистрирай се на DigitalOcean**

1. Отворете https://www.digitalocean.com/
2. Кликнете "Sign Up"
3. Вкарайте email и парола
4. Добавете payment method (кредитна карта)
5. ✅ Получавате $5 кредит за първия месец!

### **1.2 Регистрирай Домейн (Опционално)**

```
Опция 1: DigitalOcean домейн
├─ Преминете Projects → Domains
├─ Вкарайте своя домейн
└─ $5-10/година

Опция 2: Намеси домейн
├─ Namecheap.com ($0.88/година)
├─ GoDaddy.com ($1-2/година)
└─ Google Domains ($12/година)

За guide използваме:
└─ your-delovodna.com (замени със своя)
```

### **1.3 Експортирай Данни От Supabase**

```bash
# STEP 1: Експортирай цялата база данни
pg_dump -h db.nvwwdksdvocnxgckedid.supabase.co \
  -U postgres \
  -d postgres \
  --password > supabase_backup.sql

# Когда ви питане за парола:
# - User: postgres
# - Password: [查詢Supabase Password]

# STEP 2: Или експортирай чрез SQL Editor
# Supabase Dashboard → SQL Editor
# → Натиснете "Export"
# → "Download as SQL"
# → Запазите като backup.sql
```

**Как да намериш Supabase пароля:**
1. Отворете https://supabase.com/dashboard/project/nvwwdksdvocnxgckedid/settings/database
2. Копирайте "Password" (ако го видите)
3. Или направете нова парола: "Reset Password"

---

## 🚀 ФАЗА 2: СЪЗДАВАНЕ НА DIGITALOCEAN DROPLET

### **2.1 Създай Нов Droplet**

1. **Dashboard → Create → Droplets**

2. **Избери Операционна Система**
   ```
   ✅ ПРЕПОРЪЧАНО: Ubuntu 22.04 LTS x64
   (или най-новата LTS версия)
   ```

3. **Избери План (CPU/RAM)**
   ```
   ✅ $5/месец - ДОСТАТЪЧНО за вашия случай
   
   Спецификации:
   ├─ 1 vCPU
   ├─ 512 MB RAM (доста, защото PostgreSQL е лек)
   ├─ 10 GB SSD Storage
   └─ 500 GB Transfer
   ```

4. **Избери Region**
   ```
   ПРЕПОРЪЧАНО: Frankfurt, Germany (най-близко до България)
   или
   АЛТЕРНАТИВА: Amsterdam, Netherlands
   ```

5. **Избери Authentication**
   ```
   ✅ SSH Key (препоръчвам)
   или
   ✅ Password (по-просто за начало)
   ```

6. **Hostname**
   ```
   delovodna-server
   ```

7. **Натиснете "Create Droplet"** 🟢

### **2.2 Получаване на SSH Достъп**

```bash
# 1. Запишете IP адреса (например: 192.168.1.1)
# От DigitalOcean Dashboard → Your Droplets

# 2. SSH в сървъра (Linux/Mac):
ssh root@your-droplet-ip

# Windows: Използвайте PuTTY или Windows Terminal
# https://www.putty.org/
```

---

## ⚙️ ФАЗА 3: ИНСТАЛИРАЙТЕ СОФТВЕР НА СЪРВЪРА

### **3.1 Актуализирайте Система**

```bash
# Пуснете във вашия SSH terminal:

sudo apt update
sudo apt upgrade -y

# Инсталирайте основни инструменти:
sudo apt install -y curl wget git nano htop
```

### **3.2 Инсталирайте Node.js v20**

```bash
# Добавете NodeSource repository:
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -

# Инсталирайте Node.js:
sudo apt install -y nodejs

# Проверете:
node --version  # v20.x.x
npm --version   # 10.x.x
```

### **3.3 Инсталирайте PostgreSQL**

```bash
# Инсталирайте PostgreSQL 15:
sudo apt install -y postgresql postgresql-contrib

# Проверете дали работи:
sudo systemctl status postgresql
# Трябва да пише "active (running)"

# Стартирайте PostgreSQL:
sudo systemctl start postgresql
sudo systemctl enable postgresql  # Автоматично при рестарт
```

### **3.4 Инсталирайте PM2 (для управління процеса)**

```bash
sudo npm install -g pm2

# Проверете:
pm2 --version
```

### **3.5 Инсталирайте Nginx (Reverse Proxy)**

```bash
# Инсталирайте Nginx:
sudo apt install -y nginx

# Стартирайте:
sudo systemctl start nginx
sudo systemctl enable nginx

# Проверете:
sudo systemctl status nginx
```

---

## 📦 ФАЗА 4: НАСТРОЙТЕ БАЗАТА ДАННИ

### **4.1 Влезте в PostgreSQL**

```bash
# Влезте като postgres потребител:
sudo -u postgres psql

# Вече сте в PostgreSQL shell (prompt: postgres=#)
```

### **4.2 Създайте База Данни и Потребител**

```sql
-- Вкарайте тези команди в PostgreSQL:

-- Създайте база данни:
CREATE DATABASE delovodna_db;

-- Създайте потребител:
CREATE USER delovodna_user WITH PASSWORD 'your_secure_password_here';

-- Дайте права:
ALTER ROLE delovodna_user SET client_encoding TO 'utf8';
ALTER ROLE delovodna_user SET default_transaction_isolation TO 'read committed';
ALTER ROLE delovodna_user SET default_transaction_deferrable TO on;
ALTER ROLE delovodna_user SET timezone TO 'UTC';

-- Дайте всички права на базата:
GRANT ALL PRIVILEGES ON DATABASE delovodna_db TO delovodna_user;

-- Излезте:
\q
```

### **4.3 Импортирайте Supabase Данни**

```bash
# В вашия локален компютър, експортирайте Supabase база:

# Откройте Command Prompt/Terminal и напишете:
pg_dump -h db.nvwwdksdvocnxgckedid.supabase.co \
  -U postgres \
  -d postgres \
  --password > supabase_backup.sql

# Скопирайте файла към сървъра:
scp supabase_backup.sql root@your-droplet-ip:/home/

# Влезте в сървъра:
ssh root@your-droplet-ip

# Импортирайте база данни:
psql -U delovodna_user -d delovodna_db < /home/supabase_backup.sql

# Проверете дали е работило:
psql -U delovodna_user -d delovodna_db
# \dt  (вижте всички таблици)
# \q   (излез)
```

---

## 🌐 ФАЗА 5: DEPLOY НА ПРИЛОЖЕНИЕТО

### **5.1 Клонирайте Вашия Код**

```bash
# В сървъра:

cd /home

# Клонирайте вашия Git репо (или upload вашия код):
git clone https://github.com/your-username/delovodna-web.git

# или просто копирайте файлове:
# scp -r C:\Projects\delovodna-web root@your-droplet-ip:/home/

cd delovodna-web
```

### **5.2 Инсталирайте Dependencies**

```bash
# В сървъра, във папката на приложението:

npm install

# Това ще инсталира всички npm пакети
```

### **5.3 Создайте .env Файл**

```bash
# Създайте .env във вашата папка:
nano .env

# Вкарайте тази конфигурация:
```

```env
# Backend Configuration
NODE_ENV=production
PORT=3000

# PostgreSQL Database
DATABASE_URL=postgresql://delovodna_user:your_secure_password_here@localhost:5432/delovodna_db

# Node.js
NODE_OPTIONS=--max-old-space-size=256
```

```bash
# За съхраняване: Ctrl+X, след това Y, След това Enter
```

### **5.4 Създайте Backend API Server**

Создайте `server.js` файл:

```bash
nano server.js
```

Вкарайте това:

```javascript
import express from 'express';
import pkg from 'pg';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const { Client } = pkg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Serve static files (Frontend build)
app.use(express.static(path.join(__dirname, 'dist')));

// Database connection
const db = new Client({
  connectionString: process.env.DATABASE_URL
});

db.connect().catch(err => {
  console.error('Database connection failed:', err);
  process.exit(1);
});

console.log('Connected to PostgreSQL database');

// API Routes

// Get application state
app.get('/api/state', async (req, res) => {
  try {
    const result = await db.query('SELECT * FROM dms_state WHERE singleton = true');
    res.json(result.rows[0] || {});
  } catch (error) {
    console.error('Error fetching state:', error);
    res.status(500).json({ error: error.message });
  }
});

// Update application state
app.post('/api/state', async (req, res) => {
  try {
    const { documents, versions, workflow_history } = req.body;
    
    await db.query(
      `UPDATE dms_state 
       SET documents = $1, versions = $2, workflow_history = $3, revision = revision + 1 
       WHERE singleton = true`,
      [documents, versions, workflow_history]
    );
    
    const result = await db.query('SELECT revision FROM dms_state WHERE singleton = true');
    res.json({ revision: result.rows[0].revision });
  } catch (error) {
    console.error('Error updating state:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get user profiles
app.get('/api/profiles', async (req, res) => {
  try {
    const result = await db.query('SELECT id, name, role, status FROM dms_profiles');
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create user profile
app.post('/api/profiles', async (req, res) => {
  try {
    const { id, name, role, status, department, department_name } = req.body;
    
    const result = await db.query(
      `INSERT INTO dms_profiles (id, name, role, status, department, department_name) 
       VALUES ($1, $2, $3, $4, $5, $6) 
       ON CONFLICT (id) DO UPDATE SET name = $2, role = $3, status = $4 
       RETURNING *`,
      [id, name, role, status, department, department_name]
    );
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error creating profile:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get attachments
app.get('/api/attachments', async (req, res) => {
  try {
    const result = await db.query('SELECT * FROM dms_attachments');
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Serve Frontend (Catch-all for SPA routing)
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

// Error handling
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal server error' });
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  db.end();
  process.exit(0);
});
```

Натиснете: **Ctrl+X**, след това **Y**, след това **Enter**

### **5.5 Актуализирайте package.json**

```bash
nano package.json
```

Добавете `"type": "module"` и `"engines"`:

```json
{
  "name": "delovodna-web",
  "version": "1.0.0",
  "type": "module",
  "engines": {
    "node": ">=20.0.0"
  },
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview",
    "start": "node server.js",
    "server": "node server.js"
  },
  "dependencies": {
    "express": "^4.18.2",
    "cors": "^2.8.5",
    "pg": "^8.11.0",
    "dotenv": "^16.3.1",
    "@supabase/supabase-js": "^2.38.0"
  },
  "devDependencies": {
    "vite": "^6.4.0"
  }
}
```

### **5.6 Build Frontend**

```bash
# В сървъра:
npm run build

# Това ще създаде 'dist' папката със production кода
```

### **5.7 Инсталирайте Express и Зависимостите**

```bash
npm install express cors pg dotenv
```

### **5.8 Пуснете Приложението със PM2**

```bash
# Стартирайте приложението:
pm2 start server.js --name "delovodna-api"

# Вижте статуса:
pm2 status

# Вижте логовете:
pm2 logs delovodna-api

# При рестарт на сървъра, PM2 ще го пуска автоматично:
pm2 startup
pm2 save
```

---

## 🔐 ФАЗА 6: НАСТРОЙКА НА SSL И ДОМЕЙН

### **6.1 Инсталирайте Certbot (За безплатни SSL сертификати)**

```bash
sudo apt install -y certbot python3-certbot-nginx

# Получете SSL сертификат (замени your-delovodna.com със твоя домейн):
sudo certbot certonly --standalone -d your-delovodna.com

# Когда е питане, вкарайте вашия email
```

### **6.2 Настройте Nginx Reverse Proxy**

```bash
# Отворете Nginx конфигурация:
sudo nano /etc/nginx/sites-available/default
```

Замените със:

```nginx
# Redirect HTTP към HTTPS
server {
    listen 80;
    listen [::]:80;
    server_name your-delovodna.com;
    return 301 https://$server_name$request_uri;
}

# HTTPS server
server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name your-delovodna.com;

    # SSL Certificates
    ssl_certificate /etc/letsencrypt/live/your-delovodna.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/your-delovodna.com/privkey.pem;
    
    # SSL Configuration
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;

    # Logging
    access_log /var/log/nginx/delovodna_access.log;
    error_log /var/log/nginx/delovodna_error.log;

    # Proxy към Node.js сървър
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Gzip compression
    gzip on;
    gzip_types text/plain text/css text/javascript application/json;
    gzip_min_length 1000;
}
```

Натиснете: **Ctrl+X**, **Y**, **Enter**

### **6.3 Проверете и Пуснете Nginx**

```bash
# Проверете конфигурация:
sudo nginx -t
# Трябва да пише "successful"

# Пуснете Nginx:
sudo systemctl restart nginx

# Проверете статуса:
sudo systemctl status nginx
```

### **6.4 Настройте Домейн (DNS)**

Ако сте купили домейн на Namecheap/GoDaddy:

1. Отворете вашия домейн хост
2. Отидете на "DNS Settings"
3. Добавете **A Record**:
   ```
   Type: A
   Name: @
   Value: your-droplet-ip (IP адреса от DigitalOcean)
   TTL: 600
   ```
4. Добавете **CNAME Record**:
   ```
   Type: CNAME
   Name: www
   Value: your-delovodna.com
   TTL: 600
   ```

Чакайте 15-30 минути да се прокесира

### **6.5 Тестирайте SSL**

```bash
# Отворете вашия браузър и отидете на:
https://your-delovodna.com

# Трябва да видите "🔒 Secure" в браузъра
```

---

## 📱 ФАЗА 7: АКТУАЛИЗИРАЙТЕ FRONTEND КОД

Вашият Frontend (HTML/JS) трябва да conocе новия API URL.

### **7.1 Актуализирайте API URL**

В `document-management-app.js`, замените всички Supabase призиви със:

```javascript
// ПРЕДИ:
// const { data } = await supabase.from('dms_state').select('*');

// СЛЕД:
const response = await fetch('https://your-delovodna.com/api/state');
const data = await response.json();
```

### **7.2 Re-deploy Frontend**

```bash
# На сървъра:
npm run build

# PM2 ще автоматично презареди
pm2 restart delovodna-api
```

---

## 🔄 ФАЗА 8: AUTOMATIC BACKUPS

### **8.1 Создайте Backup Script**

```bash
# В сървъра:
nano /home/backup.sh
```

Вкарайте:

```bash
#!/bin/bash

# Backup directory
BACKUP_DIR="/home/backups"
DATE=$(date +%Y%m%d_%H%M%S)

# Create backup directory
mkdir -p $BACKUP_DIR

# Backup PostgreSQL database
pg_dump -U delovodna_user -d delovodna_db | gzip > $BACKUP_DIR/delovodna_backup_$DATE.sql.gz

# Remove old backups (keep last 7 days)
find $BACKUP_DIR -name "delovodna_backup_*.sql.gz" -mtime +7 -delete

echo "Backup completed: $BACKUP_DIR/delovodna_backup_$DATE.sql.gz"
```

Натиснете: **Ctrl+X**, **Y**, **Enter**

### **8.2 Направете Скрипта Executable**

```bash
chmod +x /home/backup.sh

# Пуснете го веднъж за тест:
/home/backup.sh
```

### **8.3 Настройте Automatic Daily Backups**

```bash
# Отворете crontab (scheduler):
sudo crontab -e

# Добавете тази линия в края:
0 2 * * * /home/backup.sh

# Това ще пуска backup всеки ден в 02:00 (сървърво време)

# Натиснете: Ctrl+X, Y, Enter
```

---

## 📊 ФАЗА 9: МОНИТОРИНГ И MAINTENANCE

### **9.1 Проверете Статуса**

```bash
# Статус на приложението:
pm2 status

# Логове:
pm2 logs delovodna-api

# System resources:
htop

# Disk space:
df -h

# Database size:
sudo -u postgres psql -d delovodna_db -c "SELECT pg_size_pretty(pg_database_size('delovodna_db'));"
```

### **9.2 Поддържайте SSL Сертификат (Автоматично)**

```bash
# Certbot автоматично ще го обновява
# Но проверете дали е включено:

sudo systemctl status certbot.timer
# Трябва да пише "active"
```

### **9.3 Security Updates**

```bash
# Всяка седмица:
sudo apt update
sudo apt upgrade -y

# Или настройте automatic updates:
sudo apt install -y unattended-upgrades
sudo dpkg-reconfigure -plow unattended-upgrades
```

---

## 🆘 TROUBLESHOOTING

### **Проблем: Приложението не стартира**

```bash
# Проверете логовете:
pm2 logs delovodna-api

# Рестартирайте:
pm2 restart delovodna-api

# Проверете дали Node.js работи:
node --version

# Проверете дали портът 3000 е свободен:
sudo lsof -i :3000
```

### **Проблем: Няма достъп до база данни**

```bash
# Проверете дали PostgreSQL работи:
sudo systemctl status postgresql

# Проверете дали потребителят съществува:
sudo -u postgres psql -c "\du"

# Тестирайте връзката:
psql -U delovodna_user -d delovodna_db -c "SELECT 1"
```

### **Проблем: SSL сертификат не работи**

```bash
# Проверете сертификата:
sudo certbot certificates

# Обновете ръчно:
sudo certbot renew --dry-run

# Рестартирайте Nginx:
sudo systemctl restart nginx
```

### **Проблем: Nginx връща 502 Bad Gateway**

```bash
# Проверете дали Node.js работи:
pm2 status

# Проверете Nginx логовете:
sudo tail -f /var/log/nginx/error.log

# Рестартирайте всичко:
pm2 restart delovodna-api
sudo systemctl restart nginx
```

---

## ✅ ЧЕКЛИСТ ЗА DEPLOY

```
Преди development:
[ ] Регистрирайте се на DigitalOcean
[ ] Купете домейн (опционално)
[ ] Експортирайте Supabase данни

Инсталация на сървъра:
[ ] Създайте Droplet ($5)
[ ] Инсталирайте Node.js
[ ] Инсталирайте PostgreSQL
[ ] Инсталирайте PM2
[ ] Инсталирайте Nginx

База данни:
[ ] Създайте база данни
[ ] Създайте потребител
[ ] Импортирайте Supabase данни
[ ] Проверете таблиците

Приложение:
[ ] Загрузете код
[ ] Инсталирайте dependencies
[ ] Създайте .env файл
[ ] Создайте server.js
[ ] Build frontend (npm run build)
[ ] Пуснете със PM2

SSL и домейн:
[ ] Получете SSL сертификат
[ ] Настройте Nginx
[ ] Настройте DNS записи
[ ] Проверете https://your-domain.com

Backup:
[ ] Создайте backup скрипт
[ ] Настройте cron job
[ ] Проверете първи backup

Тестване:
[ ] Отворете https://your-domain.com
[ ] Опитайте регистрация
[ ] Опитайте login
[ ] Проверете документи
[ ] Проверете attachments
```

---

## 📞 ПОДДРЪЖКА

### **Полезни Команди**

```bash
# Restart приложението
pm2 restart delovodna-api

# Stop приложението
pm2 stop delovodna-api

# Start приложението
pm2 start delovodna-api

# View real-time logs
pm2 logs delovodna-api

# Check server resources
htop

# Check disk space
df -h

# Backup базата
pg_dump -U delovodna_user -d delovodna_db > backup.sql

# Restore базата
psql -U delovodna_user -d delovodna_db < backup.sql
```

### **Контакти За Помощ**

- **DigitalOcean Support**: https://support.digitalocean.com/
- **PostgreSQL Docs**: https://www.postgresql.org/docs/
- **Node.js Docs**: https://nodejs.org/en/docs/
- **Nginx Docs**: https://nginx.org/en/docs/

---

## 🎉 ГОТОВО!

Поздравления! Вашата Деловодна система сега работи на **собствен сървър**! 🚀

```
Вашият сайт е жив на: https://your-delovodna.com
Месячна цена: $5-10
Данните са 100% ваши
Няма облак зависимост
```

Всеки месец платите малко, но имате пълна контрол! 💪
