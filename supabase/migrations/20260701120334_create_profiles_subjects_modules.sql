/*
# Create core tables: profiles, subjects, modules

1. New Tables
- `profiles` — extends auth.users with role, display_name, avatar_url, and study preferences
- `subjects` — top-level ATPL/PPL/CPL subjects (e.g., Meteorology, Navigation)
- `modules` — sub-topics within a subject (e.g., "Clouds", "Pressure Systems")

2. Security
- RLS enabled on all tables
- profiles: users can read/update their own profile; admins/mods can read all
- subjects: public read (guests can browse), admin/mod write
- modules: public read, admin/mod write
*/

-- PROFILES
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  display_name text,
  avatar_url text,
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('guest','user','premium','moderator','admin')),
  bio text,
  target_license text DEFAULT 'ATPL',
  exam_date date,
  daily_goal_minutes int DEFAULT 30,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_profile" ON profiles;
CREATE POLICY "select_own_profile" ON profiles FOR SELECT
  TO authenticated USING (auth.uid() = id);

DROP POLICY IF EXISTS "select_all_profiles_staff" ON profiles;
CREATE POLICY "select_all_profiles_staff" ON profiles FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','moderator'))
  );

DROP POLICY IF EXISTS "insert_own_profile" ON profiles;
CREATE POLICY "insert_own_profile" ON profiles FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "update_own_profile" ON profiles;
CREATE POLICY "update_own_profile" ON profiles FOR UPDATE
  TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "update_role_admin" ON profiles;
CREATE POLICY "update_role_admin" ON profiles FOR UPDATE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
  ) WITH CHECK (true);

-- SUBJECTS
CREATE TABLE IF NOT EXISTS subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text UNIQUE NOT NULL,
  description text,
  license_type text NOT NULL DEFAULT 'ATPL' CHECK (license_type IN ('ATPL','PPL','CPL','Cabin','Maintenance')),
  icon text,
  color text DEFAULT '#3b8eff',
  sort_order int DEFAULT 0,
  is_published boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE subjects ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_subjects_public" ON subjects;
CREATE POLICY "select_subjects_public" ON subjects FOR SELECT
  TO anon, authenticated USING (is_published = true);

DROP POLICY IF EXISTS "insert_subjects_staff" ON subjects;
CREATE POLICY "insert_subjects_staff" ON subjects FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','moderator'))
  );

DROP POLICY IF EXISTS "update_subjects_staff" ON subjects;
CREATE POLICY "update_subjects_staff" ON subjects FOR UPDATE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','moderator'))
  );

DROP POLICY IF EXISTS "delete_subjects_admin" ON subjects;
CREATE POLICY "delete_subjects_admin" ON subjects FOR DELETE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
  );

-- MODULES
CREATE TABLE IF NOT EXISTS modules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id uuid NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  name text NOT NULL,
  slug text NOT NULL,
  description text,
  sort_order int DEFAULT 0,
  is_published boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE (subject_id, slug)
);

ALTER TABLE modules ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_modules_public" ON modules;
CREATE POLICY "select_modules_public" ON modules FOR SELECT
  TO anon, authenticated USING (is_published = true);

DROP POLICY IF EXISTS "insert_modules_staff" ON modules;
CREATE POLICY "insert_modules_staff" ON modules FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','moderator'))
  );

DROP POLICY IF EXISTS "update_modules_staff" ON modules;
CREATE POLICY "update_modules_staff" ON modules FOR UPDATE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','moderator'))
  );

DROP POLICY IF EXISTS "delete_modules_admin" ON modules;
CREATE POLICY "delete_modules_admin" ON modules FOR DELETE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
  );

-- Indexes
CREATE INDEX IF NOT EXISTS idx_subjects_slug ON subjects(slug);
CREATE INDEX IF NOT EXISTS idx_subjects_license ON subjects(license_type);
CREATE INDEX IF NOT EXISTS idx_modules_subject ON modules(subject_id);
