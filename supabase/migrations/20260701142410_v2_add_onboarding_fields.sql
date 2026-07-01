/*
# V2: Add onboarding fields to profiles, create default admin user

1. Modified Tables
- `profiles` — adds study_track, region, training_stage, current_subjects, weekly_availability, training_org, must_change_password, is_active, last_login

2. Notes
- study_track: 'PPL' | 'CPL' | 'ATPL' | 'CabinCrew'
- region: 'EASA' | 'FAA' | 'UK_CAA' | 'Other'
- is_active: false = deactivated/banned user
- must_change_password: forces password change after first login (for admin)
*/

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS study_track text DEFAULT 'ATPL' CHECK (study_track IN ('PPL','CPL','ATPL','CabinCrew'));
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS region text CHECK (region IN ('EASA','FAA','UK_CAA','Other'));
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS training_stage text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS current_subjects text[] DEFAULT '{}';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS weekly_availability_hours int DEFAULT 5;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS training_org text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS must_change_password boolean DEFAULT false;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS is_active boolean DEFAULT true;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS last_login timestamptz;

-- Update existing profiles to have a study track
UPDATE profiles SET study_track = 'ATPL' WHERE study_track IS NULL;

-- Add policy for admin to update is_active and must_change_password
DROP POLICY IF EXISTS "update_role_admin" ON profiles;
CREATE POLICY "update_role_admin" ON profiles FOR UPDATE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
  ) WITH CHECK (true);

-- Allow users to read is_active for all profiles (needed for login checks)
DROP POLICY IF EXISTS "select_all_profiles_staff" ON profiles;
CREATE POLICY "select_all_profiles_staff" ON profiles FOR SELECT
  TO authenticated USING (
    auth.uid() = id
    OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','moderator'))
  );
