# LifeLink — Donate Blood, Save Lives

[![Open in GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/charu-aggarwal2007/LifeLink)

A full-stack, responsive Blood Bank Management Platform connecting **donors**, **patients**, **hospitals**, and **verified blood banks** on a single modern interface.

## Tech Stack
- **Frontend**: React 18, Vite, Tailwind CSS, Framer Motion, Lucide React, Recharts, Leaflet (OpenStreetMap)
- **Backend**: Node.js, Express.js
- **Database**: Persistent SQLite (`sql.js` — zero native build tools required) + included `supabase/schema.sql` PostgreSQL migration schema
- **Auth**: Salted `scrypt` password hashing, HMAC-SHA256 JWT tokens, RBAC (`donor`, `patient`, `admin`), OTP verification & password reset flows

## Demo Accounts (One-Click in Sign In Modal)
| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@lifelink.org` | `Admin@123` |
| **Donor** | `donor@lifelink.org` | `Donor@123` |
| **Patient** | `patient@lifelink.org` | `Patient@123` |

## Quick Start
```bash
# Install dependencies
npm install

# Build frontend & run full-stack server (serves UI + API on port 3001)
npm run build
npm start

# OR run frontend dev server + backend API together
npm run dev:full
```

Open **http://localhost:3001** (production) or **http://localhost:5173** (dev mode).

To reset and re-seed the sample database:
```bash
node server/seed.js --force
```

## Key Features
- **Public Landing Page**: Live network inventory stats, eligibility checker, awareness section, testimonials, FAQ, and working contact form
- **Authentication**: Sign up (Donor/Patient), Sign in, email/mobile OTP verification, forgot/reset password, and role-based dashboards
- **Find Blood**: Visual blood group cards, city/hospital/source filters, clear distinction between Verified Blood Bank Inventory and Individual Donor listings, and in-app messaging
- **Blood Inventory**: All 8 blood group cards with capacity bars, low-stock & expiring/expired batch alerts, charts, and Admin batch management
- **Blood Requests**: Guided 5-step request wizard, status tracking (`Pending`, `Approved`, `Donor Found`, `Completed`, `Cancelled`), donor Accept/Reject actions, and emergency broadcasts
- **Nearby Blood Banks**: Interactive Leaflet / OpenStreetMap map synchronized with live stock counts and directions links
- **Call Ambulance & Emergency Hub**: Direct one-tap emergency helplines (`108`, `102`, `112`, `104`), live ambulance dispatch requests (`ALS`, `BLS`, `Cardiac/Neonatal`, `Blood Courier Express`) persisted to SQLite, ETA tracking, universal `O-` donor shortcut, and Admin dispatch management
- **Donation History & Certificates**: Printable/PDF digital Appreciation Certificate generated automatically upon completed donations
- **Admin Console**: KPIs, supply-vs-demand & status analytics charts, donor verification, blood bank CRUD, inquiry inbox, and CSV report exports
