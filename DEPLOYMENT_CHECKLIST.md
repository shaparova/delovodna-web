# Деловодна Web - Deployment Checklist

Track your progress through the deployment process.

---

## 📋 Pre-Deployment (Before Starting)

- [ ] Read QUICK_START.md or DEPLOYMENT_GUIDE.md
- [ ] Have Supabase account ready
- [ ] Have Netlify account ready
- [ ] Have GitHub account ready
- [ ] Node.js 20+ installed
- [ ] npm installed
- [ ] Browser available (Chrome, Firefox, Safari, Edge)

**Credentials Saved:**
- [ ] Supabase Project URL: https://nvwwdksdvocnxgckedid.supabase.co
- [ ] Supabase Publishable Key: saved
- [ ] Database Password: saved securely

---

## 🚀 Phase 1: Database Schema Deployment

### Preparation
- [ ] Located supabase/schema.sql file
- [ ] Copied entire contents (19,967 bytes)

### Deployment
- [ ] Opened SQL Editor: https://supabase.com/dashboard/project/nvwwdksdvocnxgckedid/sql/new
- [ ] Pasted schema.sql into editor
- [ ] Clicked "Run" button
- [ ] Waited for execution to complete

### Verification
- [ ] Went to Table Editor: https://supabase.com/dashboard/project/nvwwdksdvocnxgckedid/editor
- [ ] Confirmed `dms_profiles` table exists
- [ ] Confirmed `dms_state` table exists (with 1 row)
- [ ] Confirmed `dms_attachments` table exists
- [ ] Checked Storage → Buckets → `dms-attachments` bucket exists

**If schema deployment failed:**
- [ ] Read SCHEMA_DEPLOYMENT_GUIDE.md
- [ ] Tried incremental deployment (schema-01, 02, 03)
- [ ] Tried alternative methods (psql, Node.js script)
- [ ] Schema finally deployed successfully ✓

---

## 👥 Phase 2: Create Administrator User

### Create Auth User
- [ ] Went to Auth Users: https://supabase.com/dashboard/project/nvwwdksdvocnxgckedid/auth/users
- [ ] Clicked "Create User" button
- [ ] Entered email: admin@example.com
- [ ] Entered password: (chose secure password)
- [ ] User created successfully
- [ ] Copied user UUID/ID

### Create User Profile
- [ ] Opened SQL Editor
- [ ] Ran INSERT into dms_profiles with:
  - [ ] id = (the UUID from the user above)
  - [ ] name = 'Администратор'
  - [ ] role = 'администратор'
  - [ ] status = 'активен'
  - [ ] department = 'admin'
  - [ ] department_name = 'Администрация'
- [ ] Profile created successfully

### Verification
- [ ] Ran SELECT query to verify profile exists
- [ ] Confirmed role is 'администратор'
- [ ] Confirmed status is 'активен'

---

## 💻 Phase 3: Local Development Testing

### Start Dev Server
- [ ] Opened terminal in project directory
- [ ] Ran: `npm install` (if needed)
- [ ] Ran: `npm run dev`
- [ ] Dev server started successfully
- [ ] Noted the URL: http://127.0.0.1:5173/

### Test Application
- [ ] Opened browser at http://127.0.0.1:5173/
- [ ] Application loaded without errors
- [ ] Login form displayed correctly
- [ ] All text in Bulgarian

### Test Login
- [ ] Entered admin email
- [ ] Entered admin password
- [ ] Clicked "Вход" (Login) button
- [ ] Login successful
- [ ] Dashboard/main page loaded
- [ ] Could see document list (if any)

### Test Features
- [ ] Tried to create a document
- [ ] Tried to edit a document
- [ ] Tried to delete a document
- [ ] Tried file upload (if applicable)
- [ ] All features working correctly

### Local Testing Complete
- [ ] All tests passed
- [ ] No console errors
- [ ] No network errors
- [ ] Application ready for production

---

## 🏗️ Phase 4: Build for Production

### Build Process
- [ ] Stopped dev server (Ctrl+C)
- [ ] Ran: `npm run build`
- [ ] Build completed successfully
- [ ] No errors in build output

### Verify Build Output
- [ ] Checked that `dist` folder was created
- [ ] Verified dist contains:
  - [ ] index.html
  - [ ] JavaScript files
  - [ ] CSS files
  - [ ] Other assets

### Build Verification
- [ ] Size of dist folder is reasonable (~100-500 KB)
- [ ] All assets are present
- [ ] No broken links in HTML

---

## 🌐 Phase 5: Deploy to Netlify

### Setup (Choose one method)

#### Method A: GitHub Integration (Recommended)
- [ ] Pushed code to GitHub
- [ ] Went to https://app.netlify.com
- [ ] Clicked "New site from Git"
- [ ] Connected GitHub account
- [ ] Selected repository
- [ ] Build settings configured:
  - [ ] Build command: `npm run build`
  - [ ] Publish directory: `dist`
- [ ] Deployment started automatically

#### Method B: Manual Upload
- [ ] Went to https://app.netlify.com
- [ ] Dragged and dropped `dist` folder
- [ ] Site deployed immediately

#### Method C: Netlify CLI
- [ ] Installed netlify-cli: `npm install -g netlify-cli`
- [ ] Ran: `netlify login`
- [ ] Authenticated with Netlify account
- [ ] Ran: `netlify deploy --prod`
- [ ] Site deployed to production

### Configure Environment Variables
- [ ] Opened Site settings → Build & deploy → Environment
- [ ] Added `VITE_SUPABASE_URL`
- [ ] Added `VITE_SUPABASE_ANON_KEY`
- [ ] Environment variables configured
- [ ] Redeployed site if needed

### Deployment Complete
- [ ] Site deployed successfully
- [ ] Got Netlify URL (e.g., https://your-site.netlify.app)
- [ ] Site is live

---

## ✅ Post-Deployment Verification

### Website Accessibility
- [ ] Opened production URL in browser
- [ ] Site loaded without errors
- [ ] No "Build failed" messages
- [ ] All assets loaded (no 404 errors)

### Functionality Testing
- [ ] Logged in with admin credentials
- [ ] All features working
- [ ] No console errors
- [ ] No network errors

### Performance
- [ ] Page loads in reasonable time (< 5 seconds)
- [ ] Responsive design works on mobile
- [ ] All buttons clickable
- [ ] Forms submit correctly

### Security
- [ ] SSL certificate valid (green lock in browser)
- [ ] No mixed content warnings
- [ ] Credentials not exposed in URL
- [ ] Cannot access sensitive data without login

### Monitoring
- [ ] Checked Netlify analytics
- [ ] Checked Supabase logs
- [ ] No critical errors reported
- [ ] Application is healthy

---

## 🎉 Deployment Complete!

All phases finished:
- [ ] Phase 1: Database Schema - ✅ Done
- [ ] Phase 2: Administrator User - ✅ Done
- [ ] Phase 3: Local Testing - ✅ Done
- [ ] Phase 4: Production Build - ✅ Done
- [ ] Phase 5: Netlify Deployment - ✅ Done

**Production URL:** https://your-site.netlify.app/

---

## 📊 Post-Launch Checklist

### Monitoring
- [ ] Monitor Supabase dashboard for errors
- [ ] Monitor Netlify deploy logs
- [ ] Check Supabase database statistics
- [ ] Monitor Netlify site analytics

### Documentation
- [ ] Save production URL somewhere secure
- [ ] Document any custom configurations
- [ ] Keep backup of credentials
- [ ] Document admin user credentials

### Next Steps
- [ ] Invite other users to system
- [ ] Create their profiles
- [ ] Configure their roles
- [ ] Import existing documents (if applicable)
- [ ] Train users on the system
- [ ] Collect feedback
- [ ] Plan improvements

### Maintenance
- [ ] Schedule regular backups
- [ ] Monitor error logs regularly
- [ ] Update dependencies when needed
- [ ] Keep documentation updated

---

## 🆘 If Something Goes Wrong

### Deployment Failed
- [ ] Check Netlify deploy logs
- [ ] Check build output
- [ ] Run `npm run build` locally to verify
- [ ] Check environment variables are set
- [ ] Check .env file is not being deployed
- [ ] Redeploy with `npm run build && netlify deploy --prod`

### Schema Issues
- [ ] Check SCHEMA_DEPLOYMENT_GUIDE.md
- [ ] Verify tables exist in Table Editor
- [ ] Run verification SQL queries
- [ ] Delete and redeploy if corrupted

### Login Issues
- [ ] Verify admin user exists in Auth Users
- [ ] Verify admin profile exists in dms_profiles
- [ ] Check user status is 'активен'
- [ ] Check user role is correct
- [ ] Check RLS policies in Supabase

### Performance Issues
- [ ] Check database query performance
- [ ] Review Supabase metrics
- [ ] Check Netlify CPU usage
- [ ] Consider scaling resources

### Need Help?
- [ ] Read DEPLOYMENT_GUIDE.md troubleshooting section
- [ ] Read SCHEMA_DEPLOYMENT_GUIDE.md
- [ ] Check Supabase status page
- [ ] Contact Supabase support
- [ ] Contact Netlify support

---

## 📝 Notes Section

Use this section to track your progress and notes:

```
Date: _______________
Email: _______________
Password: _______________
Production URL: _______________

Notes:
_________________________________
_________________________________
_________________________________
_________________________________
```

---

## ✨ Final Status

**Deployment Date:** _______________  
**Production URL:** _______________  
**Admin Email:** _______________  
**Status:** ✅ Live and Running  

**Deployment took:** _____ minutes

**What went smoothly:**
- 
- 
- 

**What needed help:**
- 
- 
- 

**Next improvements to make:**
- 
- 
- 

---

**Congratulations! Your Деловодна Web application is live! 🎉**

Share your production URL and start using the system!

---

*Track your progress by checking boxes as you complete each step.*

*Keep this checklist for reference in case you need to redeploy or troubleshoot.*

*Last Updated: December 16, 2026*
