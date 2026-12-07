-- PostgreSQL Schema for CollegeCompass (Neon / Supabase compatible)

CREATE TABLE IF NOT EXISTS colleges (
  id SERIAL PRIMARY KEY,
  external_key TEXT UNIQUE,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  state TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT 'India',
  address TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  rating NUMERIC(3,2) NOT NULL DEFAULT 4.5,
  reviews_count INTEGER NOT NULL DEFAULT 0,
  type TEXT NOT NULL DEFAULT 'Private',
  ownership TEXT NOT NULL DEFAULT '',
  about TEXT NOT NULL DEFAULT '',
  ranking INTEGER NOT NULL DEFAULT 100,
  fees TEXT NOT NULL DEFAULT '',
  exams_accepted TEXT NOT NULL DEFAULT '',
  highest_package TEXT NOT NULL DEFAULT '',
  average_package TEXT NOT NULL DEFAULT '',
  placements TEXT NOT NULL DEFAULT '',
  highlights TEXT NOT NULL DEFAULT '',
  facilities JSONB NOT NULL DEFAULT '[]'::jsonb,
  top_recruiters TEXT NOT NULL DEFAULT '',
  courses JSONB NOT NULL DEFAULT '[]'::jsonb,
  logo_url TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  source_image_url TEXT NOT NULL DEFAULT '',
  map_url TEXT NOT NULL DEFAULT '',
  established TEXT NOT NULL DEFAULT '',
  sync_source TEXT NOT NULL DEFAULT 'manual',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  published BOOLEAN NOT NULL DEFAULT TRUE,
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_colleges_active_pub ON colleges (is_active, published);
CREATE INDEX IF NOT EXISTS idx_colleges_state_city ON colleges (state, city);
CREATE INDEX IF NOT EXISTS idx_colleges_name_lower ON colleges (LOWER(name));
CREATE INDEX IF NOT EXISTS idx_colleges_ranking_rating ON colleges (ranking ASC, rating DESC);

CREATE TABLE IF NOT EXISTS college_images (
  id SERIAL PRIMARY KEY,
  college_id INTEGER NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
  source_url TEXT NOT NULL DEFAULT '',
  hosted_url TEXT NOT NULL,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  error_message TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_college_images_college_id ON college_images (college_id);

CREATE TABLE IF NOT EXISTS exams (
  id SERIAL PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  full_name TEXT NOT NULL DEFAULT '',
  conducting_body TEXT NOT NULL DEFAULT '',
  stream TEXT NOT NULL DEFAULT 'Engineering',
  level TEXT NOT NULL DEFAULT 'National',
  mode TEXT NOT NULL DEFAULT '',
  exam_date TEXT NOT NULL DEFAULT '',
  reg_deadline TEXT NOT NULL DEFAULT '',
  eligibility TEXT NOT NULL DEFAULT '',
  duration TEXT NOT NULL DEFAULT '',
  accepting_colleges_count TEXT NOT NULL DEFAULT '',
  syllabus TEXT NOT NULL DEFAULT '',
  exam_pattern TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS leads (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  college_id INTEGER REFERENCES colleges(id) ON DELETE SET NULL,
  college_name TEXT NOT NULL DEFAULT '',
  course TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL DEFAULT '',
  source_page TEXT NOT NULL DEFAULT 'Website',
  status TEXT NOT NULL DEFAULT 'New',
  notes TEXT NOT NULL DEFAULT '',
  assigned_to TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_leads_status_created ON leads (status, created_at DESC);

CREATE TABLE IF NOT EXISTS reviews (
  id SERIAL PRIMARY KEY,
  college_id INTEGER NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL,
  rating NUMERIC(2,1) NOT NULL DEFAULT 5.0,
  content TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING',
  review_type TEXT NOT NULL DEFAULT 'REVIEW',
  field_name TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reviews_college_status ON reviews (college_id, status);

CREATE TABLE IF NOT EXISTS site_stats (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS admin_users (
  id SERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'VIEWER',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_login_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id SERIAL PRIMARY KEY,
  actor_name TEXT NOT NULL DEFAULT 'System',
  actor_role TEXT NOT NULL DEFAULT 'SYSTEM',
  action TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs (created_at DESC);

CREATE TABLE IF NOT EXISTS sync_runs (
  id SERIAL PRIMARY KEY,
  trigger_type TEXT NOT NULL DEFAULT 'MANUAL_URL',
  source_url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'RUNNING',
  total_rows INTEGER NOT NULL DEFAULT 0,
  added_count INTEGER NOT NULL DEFAULT 0,
  updated_count INTEGER NOT NULL DEFAULT 0,
  deactivated_count INTEGER NOT NULL DEFAULT 0,
  images_synced INTEGER NOT NULL DEFAULT 0,
  failed_count INTEGER NOT NULL DEFAULT 0,
  errors JSONB NOT NULL DEFAULT '[]'::jsonb,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_sync_runs_started ON sync_runs (started_at DESC);

-- Enable Row Level Security on all public tables (defense-in-depth for Supabase Data API)
ALTER TABLE colleges ENABLE ROW LEVEL SECURITY;
ALTER TABLE college_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE site_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE sync_runs ENABLE ROW LEVEL SECURITY;

-- Student Portal & Activity Tracking Schema
CREATE SEQUENCE IF NOT EXISTS student_code_seq START 1;

CREATE TABLE IF NOT EXISTS students (
  id SERIAL PRIMARY KEY,
  student_code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  target_course TEXT NOT NULL DEFAULT '',
  preferred_city TEXT NOT NULL DEFAULT '',
  preferred_state TEXT NOT NULL DEFAULT '',
  security_hint TEXT NOT NULL DEFAULT 'Registered Phone / Recovery PIN',
  recovery_answer_hash TEXT NOT NULL DEFAULT '',
  reset_token_hash TEXT NOT NULL DEFAULT '',
  reset_expires_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'Active',
  admin_notes TEXT NOT NULL DEFAULT '',
  consent_tracking BOOLEAN NOT NULL DEFAULT TRUE,
  last_active_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_students_email_unique ON students (LOWER(email)) WHERE email <> '';
CREATE UNIQUE INDEX IF NOT EXISTS idx_students_phone_unique ON students (phone) WHERE phone <> '';
CREATE INDEX IF NOT EXISTS idx_students_last_active ON students (last_active_at DESC);

CREATE TABLE IF NOT EXISTS student_saved_colleges (
  id SERIAL PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  college_id INTEGER NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(student_id, college_id)
);

CREATE INDEX IF NOT EXISTS idx_student_saved_student ON student_saved_colleges (student_id, created_at DESC);

CREATE TABLE IF NOT EXISTS student_activities (
  id SERIAL PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  student_code TEXT NOT NULL DEFAULT '',
  activity_type TEXT NOT NULL,
  page_path TEXT NOT NULL DEFAULT '',
  college_id INTEGER,
  college_name TEXT NOT NULL DEFAULT '',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_student_act_student_time ON student_activities (student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_student_act_type_time ON student_activities (activity_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_student_act_college ON student_activities (college_id);

CREATE TABLE IF NOT EXISTS auth_rate_limits (
  key TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL DEFAULT 0,
  window_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  locked_until TIMESTAMPTZ
);

ALTER TABLE leads ADD COLUMN IF NOT EXISTS student_id INTEGER REFERENCES students(id) ON DELETE SET NULL;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS student_code TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_leads_student_id ON leads (student_id);

ALTER TABLE reviews ADD COLUMN IF NOT EXISTS student_id INTEGER REFERENCES students(id) ON DELETE SET NULL;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS student_code TEXT NOT NULL DEFAULT '';

ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_saved_colleges ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE auth_rate_limits ENABLE ROW LEVEL SECURITY;

