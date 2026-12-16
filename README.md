# Деловодна Web - Document Management System

**A modern web version of the Bulgarian document management system.**

Built with **Vite** (frontend) + **Supabase** (backend) + **Netlify** (hosting).

**Status:** ✅ Application Complete | ⏳ Ready for Database Deployment | 🚀 Ready for Production

---

## 🚀 Quick Start (3 minutes)

### See it running locally:

```bash
npm run dev
```

Then open: **http://127.0.0.1:5173/**

### Deploy to production (45 minutes):

**[👉 Follow QUICK_START.md](./QUICK_START.md)**

---

## 📚 Documentation

| Guide | Purpose |
|-------|---------|
| **[QUICK_START.md](./QUICK_START.md)** | 👈 Start here! 5-minute overview |
| **[DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md)** | Complete step-by-step deployment |
| **[SCHEMA_DEPLOYMENT_GUIDE.md](./SCHEMA_DEPLOYMENT_GUIDE.md)** | Database schema deployment details |
| **[DEPLOYMENT_CHECKLIST.md](./DEPLOYMENT_CHECKLIST.md)** | Track your progress with checkboxes |
| **[DOCUMENTATION_INDEX.md](./DOCUMENTATION_INDEX.md)** | Map of all documentation |
| **[CURRENT_STATUS.md](./CURRENT_STATUS.md)** | Project status and features |
| **[PROJECT_SUMMARY.md](./PROJECT_SUMMARY.md)** | Technical architecture overview |
| **[README_BG.md](./README_BG.md)** | Instructions in Bulgarian |

**Choose your starting point above!**

---

## ✨ What's Included

✅ **Working Web Application**
- Professional Bulgarian-language UI
- Login with email & password
- Document management (create, read, update, delete)
- File attachments (PDF, JPG, PNG)
- Role-based access control (4 roles)
- Secure authentication

✅ **Backend Ready**
- Supabase PostgreSQL database
- Pre-configured with schema
- Row Level Security (RLS) policies
- Storage bucket for attachments
- Authentication system

✅ **Deployment Ready**
- Vite build tool configured
- Netlify configuration included
- Environment variables configured
- Optimized production builds

---

## 🛠️ Local Development

### Start dev server:
```bash
npm run dev
```

### Build for production:
```bash
npm run build
```

### Run tests:
```bash
npm test
```

---

## 🌐 Deployment

### Local: http://127.0.0.1:5173/
### Production: Deploy to Netlify (see DEPLOYMENT_GUIDE.md)

---

## 📋 Requirements

- Node.js >= 20
- npm (comes with Node.js)
- Supabase account (free tier)
- Netlify account (free tier)
- GitHub account (optional, for auto-deployment)

---

## 🔐 Security

- ✅ Row Level Security (RLS) in database
- ✅ Role-based access control
- ✅ Encrypted authentication
- ✅ Secure file storage
- ✅ No hardcoded secrets

---

## 📁 Project Structure

```
delovodna-web/
├── index.html                    HTML entry point
├── document-management-app.js    Application logic
├── document-management-ui.css    Styling
├── package.json                  Dependencies
├── netlify.toml                 Netlify config
├── .env                         Environment variables
├── supabase/schema.sql          Database schema
└── [10 markdown documentation files]
```

---

## 🎯 Next Steps

### 1. Deploy Database Schema (10 min)
See: [SCHEMA_DEPLOYMENT_GUIDE.md](./SCHEMA_DEPLOYMENT_GUIDE.md)

**Most Important:** Schema deployment enables the entire application.

### 2. Create Admin User (5 min)
See: [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) Step 2

### 3. Test Locally (5 min)
Run `npm run dev` and test login with admin credentials

### 4. Deploy to Netlify (25 min)
See: [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) Step 4

**Total: ~45 minutes to live application**

---

## 💾 Configuration

Supabase credentials are already in `.env`:
```env
VITE_SUPABASE_URL=https://nvwwdksdvocnxgckedid.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_YF2KhapZFXn7B8nyxU0V5A_d84X_sfR
```

Environment variables for Netlify:
1. Add same credentials to Netlify dashboard
2. Redeploy after adding environment variables

---

## 📞 Need Help?

1. **Quick reference?** → [QUICK_START.md](./QUICK_START.md)
2. **Step-by-step guide?** → [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md)
3. **Database issues?** → [SCHEMA_DEPLOYMENT_GUIDE.md](./SCHEMA_DEPLOYMENT_GUIDE.md)
4. **Tracking progress?** → [DEPLOYMENT_CHECKLIST.md](./DEPLOYMENT_CHECKLIST.md)
5. **Bulgarian instructions?** → [README_BG.md](./README_BG.md)

---

## ✅ Verification

After deployment, verify:
- [ ] Application loads at production URL
- [ ] Can login with admin credentials
- [ ] All features work correctly
- [ ] No console errors
- [ ] SSL certificate is valid

---

## 🎉 You're Ready!

Everything is built and documented. Just follow the deployment guide and you'll be live in ~45 minutes.

**Start with:** [QUICK_START.md](./QUICK_START.md)
