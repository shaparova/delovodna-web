# Деловодна Web - Complete Deployment Guide

## Status Overview

✅ **Completed:**
- Web application scaffolding with Vite
- Supabase project creation (nvwwdksdvocnxgckedid)
- Environment configuration (.env file created)
- Local development server working (http://127.0.0.1:5173/)
- Login UI displaying in Bulgarian

⏳ **Pending:**
- Database schema deployment to Supabase PostgreSQL
- Create authentication users
- Configure RLS (Row Level Security) policies
- Netlify deployment

---

## Critical Information

### Supabase Project Credentials

```
Project ID:           nvwwdksdvocnxgckedid
Project URL:          https://nvwwdksdvocnxgckedid.supabase.co
Region:               eu-west-1 (West EU - Ireland)
Database Password:    iNw2Dm9ycIHzFEGM
Publishable Key:      sb_publishable_YF2KhapZFXn7B8nyxU0V5A_d84X_sfR
```

### Environment File (.env)

Located at: `delovodna-web/.env`

```env
VITE_SUPABASE_URL=https://nvwwdksdvocnxgckedid.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_YF2KhapZFXn7B8nyxU0V5A_d84X_sfR
```

**⚠️ Security:** Never commit the `.env` file. It's already in `.gitignore`.

---

## Step 1: Deploy Database Schema

The PostgreSQL schema defines three main tables:
- `dms_profiles` - User profiles and roles
- `dms_state` - Document state and configuration
- `dms_attachments` - File attachments

### Method A: Using Supabase SQL Editor (Recommended)

1. **Login to Supabase Dashboard**
   - Go to: https://supabase.com/dashboard
   - Select project "shaparova's Project"

2. **Open SQL Editor**
   - Click: **SQL Editor** (left sidebar)
   - Or go directly: https://supabase.com/dashboard/project/nvwwdksdvocnxgckedid/sql/new

3. **Deploy Full Schema (Recommended)**
   - Open file: `delovodna-web/supabase/schema.sql`
   - Copy entire content
   - Paste into SQL Editor
   - Click **Run** button
   - Wait for completion (may take 30-60 seconds)

   **OR if full schema fails, try incremental approach:**

   a. Create profiles table:
      - File: `delovodna-web/supabase/schema-01-profiles.sql`
      - Paste and run

   b. Create state table:
      - File: `delovodna-web/supabase/schema-02-state.sql`
      - Paste and run

   c. Create attachments and storage:
      - File: `delovodna-web/supabase/schema-03-attachments.sql`
      - Paste and run

4. **Verify Tables Were Created**
   - Click: **Table Editor** (left sidebar)
   - Should see tables: `dms_profiles`, `dms_state`, `dms_attachments`

### Method B: Using psql Command Line

If you have PostgreSQL client installed:

```bash
# From the delovodna-web directory:
psql "postgresql://postgres:iNw2Dm9ycIHzFEGM@db.nvwwdksdvocnxgckedid.supabase.co:5432/postgres" < supabase/schema.sql
```

### Method C: Using Node.js Script

```bash
# From the delovodna-web directory:
npm install pg  # Already done, but confirm it's installed

# Set the database password
export SUPABASE_DB_PASSWORD=iNw2Dm9ycIHzFEGM

# Run the deployment script
node deploy-schema.mjs
```

**Note:** This requires network access to the PostgreSQL server. It may not work from restricted networks.

---

## Step 2: Create Administrator User

After schema deployment, create an admin user for testing:

### Option A: Using Supabase Dashboard

1. Go to: https://supabase.com/dashboard/project/nvwwdksdvocnxgckedid/auth/users
2. Click **Create User** button
3. Enter:
   - **Email:** `admin@example.com`
   - **Password:** `Admin123!@#` (or your choice)
4. Click **Create User**

### Option B: Using SQL Editor

1. Go to SQL Editor
2. Run this SQL:

```sql
-- Create admin user via auth
INSERT INTO auth.users (
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at,
  role
) VALUES (
  'admin@example.com',
  crypt('Admin123!@#', gen_salt('bf')),
  now(),
  '{"provider":"email","providers":["email"]}',
  '{}',
  now(),
  now(),
  'authenticated'
) RETURNING id;
```

3. Copy the returned `id` (UUID) for the next step

4. Create the profile for this user:

```sql
-- Replace YOUR_USER_ID with the UUID from the previous step
INSERT INTO public.dms_profiles (id, name, role, status, department, department_name) VALUES (
  'YOUR_USER_ID',
  'Администратор',
  'администратор',
  'активен',
  'admin',
  'Администрация'
);
```

---

## Step 3: Test Local Application

1. **Start development server** (if not already running):
   ```bash
   cd delovodna-web
   npm run dev
   ```

2. **Open browser:**
   - Go to: http://127.0.0.1:5173/

3. **Login with admin credentials:**
   - Email: `admin@example.com`
   - Password: `Admin123!@#`

4. **Verify functionality:**
   - Login should succeed
   - Document list should appear
   - Should be able to create documents

---

## Step 4: Deploy to Netlify

### Prerequisites
- GitHub account with repository containing the app
- Netlify account (free tier works)

### Deployment Steps

1. **Build the application:**
   ```bash
   cd delovodna-web
   npm run build
   ```

2. **Verify build output:**
   - Should create `dist` folder
   - Should contain `index.html`, CSS, and JavaScript

3. **Connect to Netlify:**

   **Option A: Using Netlify CLI**
   ```bash
   npm install -g netlify-cli
   netlify login
   netlify deploy --prod
   ```

   **Option B: Using Netlify Dashboard**
   1. Go to: https://app.netlify.com
   2. Click "New site from Git"
   3. Connect your GitHub repository
   4. Configure build settings:
      - Build command: `npm run build`
      - Publish directory: `dist`
   5. Deploy

4. **Configure Environment Variables in Netlify:**
   - Go to Site settings → Build & deploy → Environment
   - Add variables:
     - `VITE_SUPABASE_URL=https://nvwwdksdvocnxgckedid.supabase.co`
     - `VITE_SUPABASE_ANON_KEY=sb_publishable_YF2KhapZFXn7B8nyxU0V5A_d84X_sfR`

5. **Configure netlify.toml** (already created):
   ```toml
   [build]
   command = "npm run build"
   publish = "dist"

   [[redirects]]
   from = "/*"
   to = "/index.html"
   status = 200
   ```

---

## Step 5: Import Existing Documents (Optional)

If you have documents from the original desktop app (SQLite):

1. **Prepare data:**
   - Export documents from original delovodna app

2. **Use migration script:**
   ```bash
   cd delovodna-web
   node supabase/migrate.mjs
   ```

3. **Or manually import via API:**
   - Use the application's document management interface

---

## Troubleshooting

### Schema Deployment Issues

**Problem:** SQL Editor shows loading spinner indefinitely

**Solutions:**
1. Wait 2-3 minutes, then refresh the page
2. Try piecemeal deployment (use schema-01, schema-02, schema-03 files)
3. Use psql or Node.js script method instead
4. Contact Supabase support if service issue

**Problem:** "Table already exists" error

**Solution:** This means schema was already deployed. You can safely ignore or:
1. Go to SQL Editor
2. Run: `DROP TABLE IF EXISTS public.dms_profiles, public.dms_state, public.dms_attachments CASCADE;`
3. Re-run schema deployment

### Authentication Issues

**Problem:** Login fails after schema deployment

**Solutions:**
1. Verify user exists in Auth section
2. Verify user has dms_profiles record (run):
   ```sql
   SELECT * FROM public.dms_profiles WHERE id = 'USER_ID';
   ```
3. Check that user role is not 'деактивиран' (inactive)

### Local Development Issues

**Problem:** `npm run dev` fails with module not found

**Solution:**
```bash
npm install
npm run dev
```

**Problem:** Supabase connection errors

**Solution:**
1. Verify .env file contains correct credentials
2. Check network connectivity
3. Verify Supabase project is running (check dashboard)

### Netlify Deployment Issues

**Problem:** Build fails

**Solutions:**
```bash
# Clean install
rm -rf node_modules package-lock.json
npm install
npm run build
```

**Problem:** Site shows blank page

**Solutions:**
1. Check browser console for errors (F12)
2. Verify environment variables in Netlify settings
3. Check that Supabase project is accessible
4. Verify CORS settings in Supabase

---

## Security Checklist

Before going to production:

- [ ] Change default admin password
- [ ] Enable 2FA in Supabase
- [ ] Review RLS policies (already configured in schema)
- [ ] Set up CORS whitelist in Supabase
- [ ] Enable SSL/TLS on custom domain
- [ ] Review storage bucket permissions
- [ ] Set up automated backups
- [ ] Enable audit logging
- [ ] Add branding and custom domain
- [ ] Review and test all role-based access

---

## Support & Documentation

- **Supabase Docs:** https://supabase.com/docs
- **Vite Docs:** https://vitejs.dev/guide/
- **Netlify Docs:** https://docs.netlify.com/
- **This Project:** See README.md and SETUP.md

---

## Next Steps

1. **Execute Step 1:** Deploy database schema
2. **Execute Step 2:** Create admin user
3. **Execute Step 3:** Test locally
4. **Execute Step 4:** Deploy to Netlify
5. **Monitor:** Check Supabase logs and Netlify analytics

---

**Last Updated:** 2026-12-16  
**Project:** Деловодна Web  
**Status:** Ready for schema deployment
