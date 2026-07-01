/*
# Create questions, answers, explanations, tags, images

1. New Tables
- `questions` — main question bank with subject, module, difficulty, type, text, status
- `answers` — answer options for each question (supports single/multiple correct)
- `explanations` — detailed explanations for questions (why correct, why wrong, tips, references)
- `question_tags` — junction table for many-to-many question ↔ tag
- `tags` — taxonomy of tags for questions
- `question_images` — image attachments for questions

2. Security
- RLS on all tables
- questions/answers/explanations: public read for published, staff write
- tags: public read, staff write
- question_images: public read, staff write
*/

-- TAGS
CREATE TABLE IF NOT EXISTS tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  slug text UNIQUE NOT NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE tags ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_tags_public" ON tags;
CREATE POLICY "select_tags_public" ON tags FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "insert_tags_staff" ON tags;
CREATE POLICY "insert_tags_staff" ON tags FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','moderator'))
  );

DROP POLICY IF EXISTS "update_tags_staff" ON tags;
CREATE POLICY "update_tags_staff" ON tags FOR UPDATE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','moderator'))
  );

DROP POLICY IF EXISTS "delete_tags_admin" ON tags;
CREATE POLICY "delete_tags_admin" ON tags FOR DELETE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
  );

-- QUESTIONS
CREATE TABLE IF NOT EXISTS questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id uuid NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  module_id uuid REFERENCES modules(id) ON DELETE SET NULL,
  question_text text NOT NULL,
  question_type text NOT NULL DEFAULT 'single' CHECK (question_type IN ('single','multiple','image','calculation','diagram')),
  difficulty text NOT NULL DEFAULT 'medium' CHECK (difficulty IN ('easy','medium','hard')),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  source text,
  "references" text,
  image_url text,
  sort_order int DEFAULT 0,
  is_free boolean DEFAULT false,
  version int DEFAULT 1,
  created_by uuid REFERENCES auth.users(id),
  updated_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE questions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_questions_public" ON questions;
CREATE POLICY "select_questions_public" ON questions FOR SELECT
  TO anon, authenticated USING (status = 'published');

DROP POLICY IF EXISTS "select_questions_staff" ON questions;
CREATE POLICY "select_questions_staff" ON questions FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','moderator'))
  );

DROP POLICY IF EXISTS "insert_questions_staff" ON questions;
CREATE POLICY "insert_questions_staff" ON questions FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','moderator'))
  );

DROP POLICY IF EXISTS "update_questions_staff" ON questions;
CREATE POLICY "update_questions_staff" ON questions FOR UPDATE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','moderator'))
  );

DROP POLICY IF EXISTS "delete_questions_admin" ON questions;
CREATE POLICY "delete_questions_admin" ON questions FOR DELETE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
  );

-- ANSWERS
CREATE TABLE IF NOT EXISTS answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id uuid NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  answer_text text NOT NULL,
  is_correct boolean NOT NULL DEFAULT false,
  sort_order int DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE answers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_answers_public" ON answers;
CREATE POLICY "select_answers_public" ON answers FOR SELECT
  TO anon, authenticated USING (
    EXISTS (SELECT 1 FROM questions q WHERE q.id = answers.question_id AND q.status = 'published')
  );

DROP POLICY IF EXISTS "select_answers_staff" ON answers;
CREATE POLICY "select_answers_staff" ON answers FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','moderator'))
  );

DROP POLICY IF EXISTS "insert_answers_staff" ON answers;
CREATE POLICY "insert_answers_staff" ON answers FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','moderator'))
  );

DROP POLICY IF EXISTS "update_answers_staff" ON answers;
CREATE POLICY "update_answers_staff" ON answers FOR UPDATE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','moderator'))
  );

DROP POLICY IF EXISTS "delete_answers_staff" ON answers;
CREATE POLICY "delete_answers_staff" ON answers FOR DELETE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','moderator'))
  );

-- EXPLANATIONS
CREATE TABLE IF NOT EXISTS explanations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id uuid NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  why_correct text,
  why_incorrect text,
  related_concepts text,
  tips text,
  "references" text,
  is_free boolean DEFAULT false,
  upvotes int DEFAULT 0,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE explanations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_explanations_public" ON explanations;
CREATE POLICY "select_explanations_public" ON explanations FOR SELECT
  TO anon, authenticated USING (
    EXISTS (SELECT 1 FROM questions q WHERE q.id = explanations.question_id AND q.status = 'published')
  );

DROP POLICY IF EXISTS "select_explanations_staff" ON explanations;
CREATE POLICY "select_explanations_staff" ON explanations FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','moderator'))
  );

DROP POLICY IF EXISTS "insert_explanations_staff" ON explanations;
CREATE POLICY "insert_explanations_staff" ON explanations FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','moderator'))
  );

DROP POLICY IF EXISTS "update_explanations_staff" ON explanations;
CREATE POLICY "update_explanations_staff" ON explanations FOR UPDATE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','moderator'))
  );

DROP POLICY IF EXISTS "delete_explanations_staff" ON explanations;
CREATE POLICY "delete_explanations_staff" ON explanations FOR DELETE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','moderator'))
  );

-- QUESTION_TAGS
CREATE TABLE IF NOT EXISTS question_tags (
  question_id uuid NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (question_id, tag_id)
);

ALTER TABLE question_tags ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_question_tags_public" ON question_tags;
CREATE POLICY "select_question_tags_public" ON question_tags FOR SELECT
  TO anon, authenticated USING (
    EXISTS (SELECT 1 FROM questions q WHERE q.id = question_tags.question_id AND q.status = 'published')
  );

DROP POLICY IF EXISTS "insert_question_tags_staff" ON question_tags;
CREATE POLICY "insert_question_tags_staff" ON question_tags FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','moderator'))
  );

DROP POLICY IF EXISTS "delete_question_tags_staff" ON question_tags;
CREATE POLICY "delete_question_tags_staff" ON question_tags FOR DELETE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','moderator'))
  );

-- QUESTION_IMAGES
CREATE TABLE IF NOT EXISTS question_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id uuid NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  image_url text NOT NULL,
  caption text,
  sort_order int DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE question_images ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_question_images_public" ON question_images;
CREATE POLICY "select_question_images_public" ON question_images FOR SELECT
  TO anon, authenticated USING (
    EXISTS (SELECT 1 FROM questions q WHERE q.id = question_images.question_id AND q.status = 'published')
  );

DROP POLICY IF EXISTS "insert_question_images_staff" ON question_images;
CREATE POLICY "insert_question_images_staff" ON question_images FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','moderator'))
  );

DROP POLICY IF EXISTS "delete_question_images_staff" ON question_images;
CREATE POLICY "delete_question_images_staff" ON question_images FOR DELETE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','moderator'))
  );

-- Indexes
CREATE INDEX IF NOT EXISTS idx_questions_subject ON questions(subject_id);
CREATE INDEX IF NOT EXISTS idx_questions_module ON questions(module_id);
CREATE INDEX IF NOT EXISTS idx_questions_status ON questions(status);
CREATE INDEX IF NOT EXISTS idx_questions_difficulty ON questions(difficulty);
CREATE INDEX IF NOT EXISTS idx_answers_question ON answers(question_id);
CREATE INDEX IF NOT EXISTS idx_explanations_question ON explanations(question_id);
CREATE INDEX IF NOT EXISTS idx_question_tags_tag ON question_tags(tag_id);
CREATE INDEX IF NOT EXISTS idx_question_images_question ON question_images(question_id);
