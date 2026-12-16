# Деловодна Web - Quick Start Guide

## 🚀 Fast Track to Deployment

### 1️⃣ Deploy Schema (5-10 min)

**Copy this entire SQL into Supabase SQL Editor:**
https://supabase.com/dashboard/project/nvwwdksdvocnxgckedid/sql/new

```sql
-- Copy contents of delovodna-web/supabase/schema.sql
-- Then click Run button
```

**File location:** `delovodna-web/supabase/schema.sql`

✅ When done: Check Table Editor - should see 3 tables

### 2️⃣ Create Admin User (2 min)

Go to: https://supabase.com/dashboard/project/nvwwdksdvocnxgckedid/auth/users

Click **Create User**:
- Email: `admin@example.com`
- Password: `Admin123!` (choose your own)

Then run this in SQL Editor:

```sql
-- Get the UUID from the user you just created
-- (visible in the Auth Users table)
-- Replace 'YOUR_USER_ID' below:

INSERT INTO public.dms_profiles (
  id, name, role, status, department, department_name
) VALUES (
  'YOUR_USER_ID',
  'Администратор',
  'администратор',
  'активен',
  'admin',
  'Администрация'
);
```

✅ When done: User can login to the app

### 3️⃣ Test Locally (1 min)

```bash
cd delovodna-web
npm run dev
```

Browser opens at: http://127.0.0.1:5173/

Login with:
- Email: `admin@example.com`
- Password: `Admin123!`

✅ When done: See document list after login

### 4️⃣ Deploy to Netlify (5-10 min)

```bash
cd delovodna-web
npm run build
```

Then:
1. Go to: https://app.netlify.com
2. Click: "New site from Git"
3. Select this repository
4. Add environment variables:
   - `VITE_SUPABASE_URL` = `https://nvwwdksdvocnxgckedid.supabase.co`
   - `VITE_SUPABASE_ANON_KEY` = `sb_publishable_YF2KhapZFXn7B8nyxU0V5A_d84X_sfR`
5. Deploy!

✅ When done: Visit your Netlify site URL

---

## 📋 Important Credentials

```
Supabase URL:      https://nvwwdksdvocnxgckedid.supabase.co
Publishable Key:   sb_publishable_YF2KhapZFXn7B8nyxU0V5A_d84X_sfR
Database Password: iNw2Dm9ycIHzFEGM
Admin Email:       admin@example.com
```

---

## 🆘 If Schema Deployment Hangs

Try smaller chunks:

**Step 1 - Profiles table only:**
```sql
-- Copy from: delovodna-web/supabase/schema-01-profiles.sql
```

**Step 2 - State table:**
```sql
-- Copy from: delovodna-web/supabase/schema-02-state.sql
```

**Step 3 - Attachments & Storage:**
```sql
-- Copy from: delovodna-web/supabase/schema-03-attachments.sql
```

---

## ✅ Verification Checklist

- [ ] Schema deployed (Tables visible in Table Editor)
- [ ] Admin user created in Auth Users
- [ ] Admin profile created in dms_profiles table
- [ ] Local dev server starts: `npm run dev`
- [ ] Can login at http://127.0.0.1:5173/
- [ ] Build succeeds: `npm run build`
- [ ] Deployed to Netlify
- [ ] Can login to production site

---

**Total Time:** ~20-30 minutes

**Most Critical Step:** Schema deployment (Step 1)

For detailed instructions, see: `DEPLOYMENT_GUIDE.md`
