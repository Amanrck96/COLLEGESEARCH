# TheCollegeCompass — College Discovery Platform & Admin CRM

A clean, database-driven college discovery platform built with **React + Vite**, **Vercel Serverless Functions (`/api`)**, **PostgreSQL** (`DATABASE_URL` via Neon or Supabase), and **Vercel Blob / Supabase Storage** for automatic campus image hosting.

All public listings, counters, reviews, exams, leads, and campus imagery are managed from the **Admin CRM (`/admin`)** with zero `localStorage` data truth and zero static JSON dumps.

---

## Architecture Overview

- **Frontend (`/src`)**: React 19, Vite 8, React Bootstrap, React Router 7.
- **API (`/api`)**: 11 Vercel Serverless Functions sharing `api/_lib/` helpers:
  - `/api/auth` — JWT login (`HttpOnly` cookie + Bearer header) for `SUPERADMIN`, `ADMIN`, `OPERATOR`, `VIEWER`
  - `/api/colleges` & `/api/colleges/[id]` — Filtered search, rankings, comparison, filters metadata, and full CRUD
  - `/api/exams` — Entrance exams catalog CRUD
  - `/api/leads` — Public form submissions (`Contact`, `Callback Request`, `Apply Inquiry`) & CRM management
  - `/api/reviews` — Public reviews/corrections submission & Admin moderation
  - `/api/stats` — Live database counters (`totalColleges`, `totalLeads`, `reviewsPending`, `lastSyncTime`) & CRM settings
  - `/api/upload` — Direct campus image upload (file or URL) to Vercel Blob or Supabase Storage
  - `/api/sync/excel` & `/api/cron/sync-sheets` — Manual `.xlsx` upload, on-demand URL sync, and scheduled Vercel Cron sync
- **Database (`/db/schema.sql`)**: PostgreSQL tables `colleges`, `college_images`, `exams`, `leads`, `reviews`, `site_stats`, `admin_users`, `audit_logs`, `sync_runs`.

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
| `fees`, `rating`, `ranking` | Tuition overview, star rating (0–5), rank integer |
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
3. Inspect the **Validation Preview** table to verify matching keys (`college_id` or `name + city`).
4. Click **Import All Rows to Postgres**. New colleges are inserted, existing colleges are updated, and changed `image_url` photos are downloaded and stored cleanly.

### Option 2: Automatic Google Sheet / Excel URL Sync (Scheduled Cron + Sync Now)
1. In Google Sheets, click **File -> Share -> Publish to web** and publish as **Microsoft Excel (`.xlsx`)** or **CSV**, or use your sheet's `/export?format=xlsx` link.
2. Paste the URL into **Automatic Google Sheet / Excel URL Sync** and click **Save URL**.
3. Click **Sync Now** to run immediately (or let Vercel Cron run automatically on schedule; Pro plan supports `0 * * * *` hourly, Hobby runs daily `0 2 * * *` — or trigger `/api/cron/sync-sheets` hourly via an external scheduler with `Authorization: Bearer <CRON_SECRET>`):
   - **Image re-hosting**: If `image_url` changed since the last sync, the image is downloaded, validated (`image/*`, <= 10MB), uploaded to Vercel Blob / Supabase Storage, and saved in `college_images` + `colleges.image_url`. Unchanged URLs are skipped. If an image URL fails, the previous image is preserved and the failure is logged.
   - **Deactivation**: Setting `status = inactive` (or enabling *"Full catalog replace"* to deactivate rows removed from the sheet) marks colleges inactive without losing historical leads or audit records.
   - **Monitoring**: Every manual and cron run is recorded in **`sync_runs`** with `added`, `updated`, `deactivated`, `images_synced`, `failed`, and row-level errors.
