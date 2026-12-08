# TheCollegeCompass — College Discovery Platform & Admin CRM

A clean, database-driven college discovery platform built with **React + Vite**, **Vercel Serverless Functions (`/api`)**, **PostgreSQL** (`DATABASE_URL` via Neon or Supabase), and **Vercel Blob / Supabase Storage** for automatic campus image hosting.

All public listings, counters, reviews, exams, leads, and campus imagery are managed from the **Admin CRM (`/admin`)** with zero `localStorage` data truth and zero static JSON dumps.

---

## Architecture Overview

- **Frontend (`/src`)**: React 19, Vite 8, React Bootstrap, React Router 7, English/Hindi toggle (`EN` / `हिंदी`), interactive numeric fee range slider, dynamic filter headers & removable chips, and `/study-abroad` global admissions hub.
- **Shared Utilities (`/shared/feeUtils.js`)**: Single source of truth for INR/USD numeric fee parsing (`feeMin`, `feeMax`, `feeCurrency`), formatted fee display (`₹1.2L/year`, `$18K/year`, or `"Fee not available"`), and Excel duplicate-fee validation (`>50%` check).
- **API (`/api`)**: 11 Vercel Serverless Functions sharing `api/_lib/` helpers:
  - `/api/auth` — Admin JWT login (`HttpOnly` cookie + Bearer header) for `SUPERADMIN`, `ADMIN`, `OPERATOR`, `VIEWER`
  - `/api/students` — Student registration (`STU-XXXXXX` ID), bcrypt + `HttpOnly` JWT login (`cc_student_token`), rate limiting (`auth_rate_limits`), forgot/reset password, saved colleges, activity telemetry, and Admin CRM student timeline endpoints
  - `/api/colleges` & `/api/colleges/[id]` — Multi-filter search, Gemini/NLP smart fallback (`mode=suggest`), rankings, comparison, filters metadata, and full CRUD
  - `/api/exams` — Entrance exams catalog CRUD
  - `/api/leads` — Public form submissions (`Contact`, `Callback Request`, `Apply Inquiry`, `Newsletter`) auto-linked to logged-in students & CRM management
  - `/api/reviews` — Public reviews/corrections submission & Admin moderation
  - `/api/stats` — Live database counters (`totalColleges`, `totalLeads`, `reviewsPending`, `totalStudents`, `newStudentsToday`, `activeStudentsNow`, `mostSearchedColleges`, `lastSyncTime`), audit logs (`auditLogs=1`), & CRM settings
  - `/api/upload` — Direct campus image upload (file or URL) to Vercel Blob or Supabase Storage
  - `/api/sync/excel` & `/api/cron/sync-sheets` — Manual `.xlsx` upload, on-demand URL sync, and scheduled Vercel Cron sync
- **Database (`/db/schema.sql`)**: PostgreSQL tables `colleges`, `college_images`, `exams`, `leads`, `reviews`, `site_stats`, `admin_users`, `audit_logs`, `sync_runs`, `students`, `student_saved_colleges`, `student_activities`, `auth_rate_limits`.

---

## Setup & Deployment

1. Copy `.env.example` to `.env` and fill in:
   - `DATABASE_URL` (PostgreSQL connection string from Neon or Supabase)
   - `JWT_SECRET` (random secret for signing admin sessions)
   - `CRON_SECRET` (secret used by Vercel Cron `Authorization: Bearer`)
   - Either `BLOB_READ_WRITE_TOKEN` (Vercel Blob) **or** `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` (Supabase Storage)
   - Optional initial admin login overrides: `ADMIN_EMAIL`, `ADMIN_PASSWORD`
2. Install & seed PostgreSQL:
   ```bash
   npm install
   npm run db:seed
   ```
3. Develop locally (mounts Vite + `/api` handlers together on port `5173`):
   ```bash
   npm run dev
   ```
4. Deploy on Vercel:
   - Connect your repository or run `vercel --prod`.
   - Set all environment variables above in **Vercel Project Settings -> Environment Variables**.
   - `vercel.json` automatically configures the scheduled cron job (`/api/cron/sync-sheets` daily at `0 2 * * *` on Hobby; set `0 * * * *` on Pro for hourly) and SPA + `/api` routing.

---

## How to Use Excel Sync

Open **`/admin` -> Excel & Auto Sync** (requires `ADMIN` or `SUPERADMIN` role).

### Supported Columns

Download a ready-to-use `.xlsx` template directly via **"Download Template (.xlsx)"** in the Admin CRM.

| Column | Notes |
|---|---|
| `college_id` | Optional unique key (`external_key` or numeric DB ID) for exact matching |
| `name` | **Required**. Used with `city` as composite match key when `college_id` is absent |
| `short_name` | Acronym / short name |
| `city`, `state`, `country` | Location fields |
| `type` | e.g. `Private`, `Government`, `Autonomous` |
| `fees`, `fee_min`, `fee_max`, `fee_currency` | Formatted summary/range (`₹3.8L/year`), numeric min/max annual fee, currency (`INR` or `USD`), rating (0–5), rank integer |
| `rating`, `ranking` | Star rating (0–5) and numeric rank integer |
| `highest_package`, `average_package`, `placements` | Placement statistics |
| `exams_accepted` | Comma-separated entrance exams |
| `courses` | Pipe-separated titles (`B.Tech CSE \| MBA Finance`) or JSON array |
| `website`, `phone`, `email`, `about` | Institute contact & description |
| `image_url` | Public HTTP(S) image URL — downloaded, validated, and re-hosted automatically |
| `status` | `active` or `inactive` (setting `inactive` hides the college on the public site) |
| `featured` | `true` or `false` (controls Home Page showcase) |

### Option 1: Manual Excel Upload
1. Choose an `.xlsx`, `.xls`, or `.csv` file.
2. Adjust the **Column Mapping** dropdowns if your spreadsheet uses custom header names.
3. Inspect the **Validation Preview** table to verify matching keys (`college_id` or `name + city`), parsed annual fee display, and any **Duplicate Fee Warning** alert (triggered automatically if more than `50%` of uploaded rows share an identical fee value).
4. Click **Import All Rows to Postgres**. New colleges are inserted, existing colleges are updated, and changed `image_url` photos are downloaded and stored cleanly.

### Option 2: Automatic Google Sheet / Excel URL Sync (Scheduled Cron + Sync Now)
1. In Google Sheets, click **File -> Share -> Publish to web** and publish as **Microsoft Excel (`.xlsx`)** or **CSV**, or use your sheet's `/export?format=xlsx` link.
2. Paste the URL into **Automatic Google Sheet / Excel URL Sync** and click **Save URL**.
3. Click **Sync Now** to run immediately (or let Vercel Cron run automatically on schedule; Pro plan supports `0 * * * *` hourly, Hobby runs daily `0 2 * * *` — or trigger `/api/cron/sync-sheets` hourly via an external scheduler with `Authorization: Bearer <CRON_SECRET>`):
   - **Image re-hosting**: If `image_url` changed since the last sync, the image is downloaded, validated (`image/*`, <= 10MB), uploaded to Vercel Blob / Supabase Storage, and saved in `college_images` + `colleges.image_url`. Unchanged URLs are skipped. If an image URL fails, the previous image is preserved and the failure is logged.
   - **Deactivation**: Setting `status = inactive` (or enabling *"Full catalog replace"* to deactivate rows removed from the sheet) marks colleges inactive without losing historical leads or audit records.
   - **Monitoring**: Every manual and cron run is recorded in **`sync_runs`** with `added`, `updated`, `deactivated`, `images_synced`, `failed`, and row-level errors.

---

## Student Portal & CRM Activity Tracking

- **Student Portal (`/student/register`, `/student/login`, `/student/forgot-password`, `/student/dashboard`)**:
  - Separate authentication (`cc_student_token` `HttpOnly` JWT cookie) from Admin CRM sessions, with Postgres-backed brute-force rate limiting (`auth_rate_limits`) and bcrypt password hashing.
  - Registration issues a unique `STU-XXXXXX` ID (`student_code_seq`) and displays a counselling activity-tracking privacy notice.
  - Tracks `PAGE_VIEW`, `TIME_SPENT`, `SEARCH`, `COLLEGE_VIEW`, `COLLEGE_SAVE`, `COLLEGE_UNSAVE`, `COMPARE`, `REVIEW_SUBMIT`, `LEAD_SUBMIT`, `LOGIN`, and `LOGOUT` to PostgreSQL (`student_activities`), while auto-linking submitted leads and reviews to `student_id`.
- **Admin CRM (`https://thecollegecompass.vercel.app/admin`) — Full Website & Operations Control**:
  - **Role-Based Access Control (`Settings & Staff`)**: Create staff accounts (`SUPERADMIN`, `ADMIN`, `OPERATOR`, `VIEWER`), change roles inline, reset passwords, enable/disable accounts, and remove users (`403` enforced on write endpoints).
  - **Full Website Design, Branding, Navigation & Contact Control (`Settings & Staff`)**: Edit Brand name parts, live Top Announcement Banner toggle/text/link, Homepage Hero Headline/Subtitle/Background Image (URL or Vercel Blob upload), Bottom Career Guidance CTA Banner, About Page copy, Contact Email/Phone/Address, Footer Description, Social Media URLs, and dynamic Footer Quick Links & Popular Categories rows live with zero redeploy.
  - **Public Content CMS (`🗞️ News & Scholarships`)**: Full Add / Edit / Delete management for public Scholarships (`/scholarships`) and Education News & Articles (`/news`, with Vercel Blob image upload) stored in PostgreSQL (`site_stats`).
  - **Entrance Exams Manager (`📝 Exams`)**: Full Add / Edit / Delete over all exam fields (Dates, Registration Deadline, Mode, Duration, Eligibility, Syllabus, Pattern, Accepting Colleges, Official Website, and Banner upload).
  - **Colleges, Leads, Reviews & Students (`🎓 Students`)**: Manual & Excel/Sheet-synced College catalog CRUD, Leads search (by name, email, phone, college, `STU-...`, or notes) + manual Add/Edit/Delete + Excel export, Reviews moderation, full Student Profile editor + Activity Timeline modal (`saved`/`viewed` colleges, search history, linked leads, counselor notes/status, `.xlsx` export, and Delete), plus full Audit Logs.

---

## Verification & Test Report

See [TEST_REPORT.md](./TEST_REPORT.md) and captured verification screenshots in [docs/screenshots/](./docs/screenshots/) for live production test results covering all `/colleges` filters, end-to-end Student lifecycles, Admin CRM modules, Excel/Vercel Blob image sync, and desktop/mobile responsiveness checks.
