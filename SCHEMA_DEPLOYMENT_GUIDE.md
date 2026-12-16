# Schema Deployment - Detailed Guide

This guide walks through deploying the PostgreSQL schema to your Supabase database.

---

## Overview

The database schema defines three essential tables:
- `dms_profiles` - User profiles and roles
- `dms_state` - Document state and configuration  
- `dms_attachments` - File attachments metadata

The schema also includes:
- Row Level Security (RLS) policies
- Database functions for access control
- Storage bucket configuration
- Constraints and validations

---

## Recommended Method: Incremental Deployment

If the full schema deployment hangs, try deploying incrementally with the split files. This allows you to identify which part causes issues.

### Step 1: Deploy Profiles Table

**File:** `delovodna-web/supabase/schema-01-profiles.sql`

**Contents:**
```sql
-- Create dms_profiles table
create table public.dms_profiles (
  id uuid primary key references auth.users(id) on delete restrict,
  name text not null check (length(trim(name)) > 0),
  role text not null check (role in ('администратор', 'мениджър', 'служител', 'преглед')),
  status text not null default 'активен' check (status in ('активен', 'деактивиран')),
  department text not null default '',
  department_name text not null default '',
  created_at timestamptz not null default now()
);
```

**To Deploy:**
1. Go to: https://supabase.com/dashboard/project/nvwwdksdvocnxgckedid/sql/new
2. Copy entire SQL from schema-01-profiles.sql
3. Paste into SQL Editor
4. Click "Run"
5. Should complete in 1-2 seconds

**To Verify:**
- Go to: https://supabase.com/dashboard/project/nvwwdksdvocnxgckedid/editor
- Should see `dms_profiles` table in list
- Table should have 7 columns: id, name, role, status, department, department_name, created_at

### Step 2: Deploy State Table

**File:** `delovodna-web/supabase/schema-02-state.sql`

**Contents:**
```sql
-- Create dms_state table
create table public.dms_state (
  singleton boolean primary key default true check (singleton),
  revision bigint not null default 0,
  documents jsonb not null default '[]',
  versions jsonb not null default '{}',
  workflow_history jsonb not null default '[]',
  legacy_users jsonb not null default '[]',
  import_id text
);

-- Initialize with default row
insert into public.dms_state(singleton) values (true);
```

**To Deploy:**
1. Same process as Step 1
2. Copy schema-02-state.sql
3. Paste and Run

**To Verify:**
- In Table Editor, should see `dms_state` table
- Table should have 1 row (the default singleton row)
- Columns: singleton, revision, documents, versions, workflow_history, legacy_users, import_id

### Step 3: Deploy Attachments & Storage

**File:** `delovodna-web/supabase/schema-03-attachments.sql`

This is the most complex step as it includes:
- Attachments table
- Storage bucket
- RLS policies
- Security functions

**To Deploy:**
1. Copy schema-03-attachments.sql
2. Paste into SQL Editor
3. Run

**To Verify:**
- Table Editor should show `dms_attachments` table
- Storage buckets should include `dms-attachments` bucket
- Auth Policies should show multiple policies created

---

## Full Schema Deployment (Alternative)

If you prefer to deploy everything at once instead of incremental approach:

**File:** `delovodna-web/supabase/schema.sql`

**To Deploy:**
1. Go to: https://supabase.com/dashboard/project/nvwwdksdvocnxgckedid/sql/new
2. Copy entire contents of schema.sql
3. Paste into SQL Editor
4. Click "Run"
5. Wait 30-60 seconds for completion

**Expected:** All 3 tables and policies created at once

**Advantages:**
- One operation instead of three
- Consistent state

**Disadvantages:**
- Takes longer
- If it fails, harder to debug which part failed
- More likely to timeout in browser

---

## If Schema Deployment Hangs

If the SQL Editor shows a loading spinner that never completes:

### Quick Fix #1: Wait Longer
1. Wait 2-3 minutes without touching anything
2. Sometimes the browser UI is slow but execution continues
3. After 3 minutes, refresh page and check Table Editor

### Quick Fix #2: Refresh and Retry
1. Close the SQL Editor tab
2. Go to: https://supabase.com/dashboard/project/nvwwdksdvocnxgckedid/sql/new
3. Try again with fresh page

### Quick Fix #3: Use Smaller Chunks
1. If full schema hangs, try schema-01-profiles.sql first
2. After that succeeds, try schema-02-state.sql
3. Then try schema-03-attachments.sql
4. Even smaller: Try just the CREATE TABLE statements without functions

### Alternative Method #1: psql Command Line

If you have PostgreSQL client installed:

```bash
# From the project directory
psql "postgresql://postgres:iNw2Dm9ycIHzFEGM@db.nvwwdksdvocnxgckedid.supabase.co:5432/postgres" < supabase/schema.sql
```

**Advantages:**
- Faster than browser UI
- Better error messages
- Can handle larger files

**Disadvantages:**
- Requires PostgreSQL installed
- May not work from restricted networks

**How to get psql:**
- Mac: `brew install postgresql`
- Windows: Install PostgreSQL from https://www.postgresql.org/download/
- Linux: `sudo apt-get install postgresql-client`

### Alternative Method #2: Supabase CLI

If you have Node.js and want to use Supabase tools:

```bash
# Install Supabase CLI
npm install -g supabase

# Login
supabase login

# Link to project
supabase link --project-ref nvwwdksdvocnxgckedid

# Deploy schema
supabase db push
```

### Alternative Method #3: Node.js Script

Already prepared for you:

```bash
# From the project directory
export SUPABASE_DB_PASSWORD=iNw2Dm9ycIHzFEGM
node deploy-schema.mjs
```

**Note:** Requires network access to PostgreSQL. May not work from restricted networks.

---

## Verifying Deployment Success

After running any deployment method, verify tables were created:

### Method 1: Table Editor
1. Go to: https://supabase.com/dashboard/project/nvwwdksdvocnxgckedid/editor
2. Left sidebar should show:
   - `public` schema (expand it)
   - Under it: `dms_profiles`, `dms_state`, `dms_attachments` tables

### Method 2: SQL Query
Run this query in SQL Editor:

```sql
-- Check if tables exist
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name LIKE 'dms_%'
ORDER BY table_name;
```

Expected output:
```
dms_attachments
dms_profiles
dms_state
```

### Method 3: Check Row Counts
```sql
SELECT 
  'dms_profiles' as table_name, COUNT(*) as rows FROM public.dms_profiles
UNION ALL
SELECT 'dms_state', COUNT(*) FROM public.dms_state
UNION ALL
SELECT 'dms_attachments', COUNT(*) FROM public.dms_attachments;
```

Expected output:
```
table_name       | rows
-----------------+------
dms_profiles     | 0
dms_state        | 1
dms_attachments  | 0
```

---

## Troubleshooting Specific Errors

### Error: "table already exists"
This means the schema was already partially deployed.

**Solution:**
```sql
-- Drop all tables (careful! this deletes data)
DROP TABLE IF EXISTS public.dms_attachments CASCADE;
DROP TABLE IF EXISTS public.dms_state CASCADE;
DROP TABLE IF EXISTS public.dms_profiles CASCADE;

-- Then re-run the schema deployment
```

### Error: "function already exists"
Similar to above - partial deployment.

**Solution:**
```sql
-- Drop all functions
DROP FUNCTION IF EXISTS public.dms_active_role() CASCADE;
DROP FUNCTION IF EXISTS public.dms_can_add_attachment(uuid,text,text,uuid) CASCADE;
DROP FUNCTION IF EXISTS public.dms_can_upload_path(text) CASCADE;
DROP FUNCTION IF EXISTS public.dms_profile_json(public.dms_profiles) CASCADE;
DROP FUNCTION IF EXISTS public.dms_get_state() CASCADE;
DROP FUNCTION IF EXISTS public.dms_set_state(jsonb) CASCADE;

-- Then re-run the schema deployment
```

### Error: "column references relation... which does not exist"
One table depends on another that wasn't created.

**Solution:**
- Use incremental approach (schema-01, 02, 03)
- Each step builds on the previous one
- If step 2 fails, ensure step 1 succeeded first

### Error: "permission denied"
User doesn't have permissions to create objects.

**Solution:**
- Use the default database user (usually provided by Supabase)
- Don't try to run as a custom user
- Check Supabase project is active (healthy status)

### Error: "database is locked"
Another operation is in progress.

**Solution:**
1. Wait a few seconds
2. Refresh the page
3. Try again
4. If persists, check database status page

---

## Success Indicators

After successful deployment, you should see:

### In Table Editor:
- ✅ `dms_profiles` table with 7 columns
- ✅ `dms_state` table with 1 row
- ✅ `dms_attachments` table (empty)
- ✅ All tables in `public` schema

### In Storage (Buckets):
- ✅ `dms-attachments` bucket

### In Auth Policies:
- ✅ Multiple policies prefixed with `dms_`

### In Functions:
- ✅ Functions prefixed with `dms_`

---

## Next Steps After Deployment

Once schema is deployed successfully:

1. **Create Admin User** (see DEPLOYMENT_GUIDE.md Step 2)
   ```sql
   INSERT INTO auth.users (email, encrypted_password, ...) VALUES (...)
   ```

2. **Create Admin Profile**
   ```sql
   INSERT INTO public.dms_profiles (id, name, role, ...) VALUES (...)
   ```

3. **Test Locally**
   ```bash
   npm run dev
   # Try logging in
   ```

4. **Deploy to Netlify**
   ```bash
   npm run build
   # Connect to Netlify
   ```

---

## Getting Help

If you're stuck:

1. **Check error message** - SQL errors are usually clear about what failed
2. **Try incremental deployment** - Narrows down the problem
3. **Check Supabase status** - https://status.supabase.com
4. **Contact Supabase support** - https://supabase.com/support
5. **Check PostgreSQL docs** - https://www.postgresql.org/docs/

---

**Key Point:** The most important thing is to get the schema deployed. Once that's done, everything else is straightforward. Take your time, follow the steps carefully, and don't hesitate to try alternative methods if one approach doesn't work.
