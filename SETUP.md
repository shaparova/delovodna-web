# Деловодна Web - Setup Guide

This guide explains how to set up and deploy the Деловодна document management web application.

## Prerequisites

- Node.js >= 20
- Supabase account (free tier is sufficient for testing)
- Netlify account (for deployment)

## Setup Steps

### 1. Supabase Project Creation ✓

A Supabase project has been created with the following credentials:

- **Project ID:** `nvwwdksdvocnxgckedid`
- **Project URL:** `https://nvwwdksdvocnxgckedid.supabase.co`
- **Region:** eu-west-1 (West EU - Ireland)
- **Database Password:** Store it in a password manager or deployment secret store

### 2. Environment Variables ✓

The `.env` file has been created with the Supabase credentials:

```env
VITE_SUPABASE_URL=https://nvwwdksdvocnxgckedid.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_KEY
```

### 3. Database Schema Deployment

The PostgreSQL schema needs to be deployed to the Supabase database. The schema file is located at:
- `supabase/schema.sql` (19,967 bytes)

#### Option A: Using Browser SQL Editor (Recommended for small updates)

1. Go to: https://supabase.com/dashboard/project/nvwwdksdvocnxgckedid/sql
2. Copy the entire contents of `supabase/schema.sql`
3. Paste into the SQL Editor
4. Click "Run" button
5. Wait for execution to complete

#### Option B: Using psql (Recommended for full deployment)

```bash
psql "$SUPABASE_DATABASE_URL" < supabase/schema.sql
```

#### Option C: Using Node.js script

```bash
# Install pg package (already done)
npm install pg

# Set environment variable
export SUPABASE_DB_PASSWORD=<database_password_from_supabase>

# Run deployment
node deploy-schema.mjs
```

Note: This option requires network access to the database, which may not work from certain environments.

### 4. Database Password Security

**IMPORTANT:** The database password is secret and must not be committed.

- Store this password in a secure location (e.g., password manager)
- Do NOT commit this password to version control
- The `.env.deploy` file should be added to `.gitignore`

### 5. Create Administrator User (After Schema Deployment)

Once the schema is deployed, you need to create an admin user:

1. Go to: https://supabase.com/dashboard/project/nvwwdksdvocnxgckedid/auth/users
2. Click "Create User" or use the SQL command:

```sql
-- Create admin user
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
  crypt('<choose-a-strong-password>', gen_salt('bf')),
  now(),
  '{"provider":"email","providers":["email"]}',
  '{}',
  now(),
  now(),
  'authenticated'
);

-- Create corresponding profile
INSERT INTO public.dms_profiles (id, name, role, status, department, department_name, created_at)
SELECT id, 'Administrator', 'администратор', 'активен', '', '', now()
FROM auth.users WHERE email = 'admin@example.com';
```

### 6. Local Development

```bash
# Install dependencies (if not already done)
npm install

# Start development server
npm run dev

# Server will run at: http://localhost:5173
```

The app should now be functional with:
- Supabase authentication
- Document management interface
- File upload/download capabilities
- Role-based access control

### 7. Migrate Existing Data

If you have existing SQLite data from the original Delovodna application:

```bash
# Set required environment variables
export VITE_SUPABASE_URL=https://nvwwdksdvocnxgckedid.supabase.co
export SUPABASE_SERVICE_ROLE_KEY=<service_role_key_from_supabase>
export DMS_SQLITE_PATH=<path_to_original_database>

# Run migration
node supabase/migrate.mjs
```

### 8. Build for Production

```bash
# Build static files
npm run build

# Output will be in ./dist/
```

### 9. Deploy to Netlify

```bash
# Install Netlify CLI
npm install -g netlify-cli

# Deploy
netlify deploy --prod --dir=dist
```

Or use the Netlify web UI:

1. Connect your repository to Netlify
2. Set build command: `npm run build`
3. Set publish directory: `dist`
4. Add environment variable: `VITE_SUPABASE_URL=https://nvwwdksdvocnxgckedid.supabase.co`
5. Add environment variable: `VITE_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_KEY`
6. Deploy

## Project Structure

```
delovodna-web/
├── index.html                 # Main HTML file
├── document-management-ui.css # Styling
├── document-management-app.js # Main application logic
├── upload-validation.js       # File upload validation
├── package.json              # Dependencies
├── vite.config.js           # Vite build configuration
├── .env                      # Environment variables (not in git)
├── .env.example             # Template for .env
├── netlify.toml             # Netlify configuration
└── supabase/
    ├── schema.sql            # Database schema
    ├── migrate.mjs          # Migration script for SQLite → Supabase
    └── migrate.test.mjs     # Migration tests
```

## Troubleshooting

### Schema Deployment Hangs

If the browser SQL Editor appears to hang:

1. Close the browser and try again
2. Try using psql directly with smaller chunks of SQL
3. Check the database logs: https://supabase.com/dashboard/project/nvwwdksdvocnxgckedid/logs

### Authentication Fails

- Check that the database schema was fully deployed
- Verify the `auth.users` and `dms_profiles` tables exist
- Ensure RLS (Row Level Security) policies are in place

### App Won't Load

- Check browser console for errors (F12 → Console)
- Verify `.env` file contains correct Supabase credentials
- Check network tab to see if API calls are reaching Supabase

## Next Steps

1. ✓ Supabase project created
2. ✓ Environment variables configured
3. ⏳ **Deploy schema to database** (using one of the options above)
4. ⏳ Create administrator user
5. ⏳ Test locally with `npm run dev`
6. ⏳ Deploy to Netlify
7. ⏳ Configure custom domain (optional, Pro plan feature)

## Support

For issues, refer to:
- [Supabase Documentation](https://supabase.com/docs)
- [Vite Documentation](https://vitejs.dev)
- [Netlify Documentation](https://docs.netlify.com)
