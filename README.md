# LifeLink

[![Open in GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/charu-aggarwal2007/LifeLink)

LifeLink is a full-stack blood bank management and emergency ambulance response web application built to connect donors, patients, hospitals, and verified blood banks on one platform.

![LifeLink Dashboard](docs/screenshots/dashboard.png)

## Features
- **Public portal:** Live blood group availability, eligibility checker, FAQ, and contact form.
- **Role-based accounts:** Donor, Patient, and Admin logins with email/mobile OTP verification and password reset flows (codes shown in-app for local testing).
- **Find Blood:** Filter by blood group, city, hospital, or source, with verified blood bank stock clearly separated from individual donor listings.
- **Blood Inventory:** Cards for all 8 blood groups, batch expiry tracking, low-stock/expired alerts, and admin batch management.
- **Blood Requests:** 5-step request wizard, status tracking (`Pending`, `Approved`, `Donor Found`, `Completed`, `Cancelled`), and donor accept/decline controls.
- **Nearby Blood Banks:** Interactive Leaflet / OpenStreetMap map with stock popups and directions links.
- **Call Ambulance & Emergency Hub:** Quick-dial `108` / `112` / `102` / `104` buttons, ambulance dispatch logging (`ALS`, `BLS`, `Cardiac`, `BloodCourier`), and admin dispatch tracking.
- **Donation History & Certificates:** Auto-generated printable donation certificates.
- **Admin Console:** Supply-vs-demand charts, donor verification, blood bank CRUD, inquiry inbox, and CSV exports.

## Tech Stack
- Frontend: React 18, Vite, Tailwind CSS, Framer Motion, Lucide React, Recharts, Leaflet
- Backend: Node.js + Express + SQLite (`sql.js`) for local/Codespaces runs
- Optional shared hosting port: PHP 8 + MySQL (`infinityfree-deploy/`)
- Optional Postgres schema: `supabase/schema.sql`

## Demo Accounts
| Role | Email | Password |
| :--- | :--- | :--- |
| Admin | `admin@lifelink.org` | `Admin@123` |
| Donor | `donor@lifelink.org` | `Donor@123` |
| Patient | `patient@lifelink.org` | `Patient@123` |

## Running Locally
```bash
npm install
node server/seed.js --force
npm run build
npm start
```
Then open `http://localhost:3001`.

For development with hot reload:
```bash
npm run dev:full
```
*(API runs on port `3001`, Vite dev server on `5173`.)*

## Deploying on InfinityFree
See [infinityfree-deploy/INFINITYFREE_SETUP.md](infinityfree-deploy/INFINITYFREE_SETUP.md) for the PHP + MySQL setup steps and `lifelink_mysql.sql` import file.
