export type UserRole = 'guest' | 'user' | 'premium' | 'moderator' | 'admin';

export type QuestionType = 'single' | 'multiple' | 'image' | 'calculation' | 'diagram';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type QuestionStatus = 'draft' | 'published' | 'archived';
export type StudyMode = 'learning' | 'exam' | 'quick_quiz' | 'weak_topic' | 'bookmarked' | 'incorrect';
export type LicenseType = 'ATPL' | 'PPL' | 'CPL' | 'Cabin';
export type StudyTrack = 'PPL' | 'CPL' | 'ATPL' | 'CabinCrew';
export type Region = 'EASA' | 'FAA' | 'UK_CAA' | 'Other';
export type ReportType = 'error' | 'typo' | 'outdated' | 'duplicate' | 'other';
export type ReportStatus = 'open' | 'reviewing' | 'resolved' | 'rejected';
export type ActivityType = 'study_session' | 'bookmark' | 'flashcard' | 'quiz_complete' | 'login' | 'profile_update';

export interface Profile {
  id: string;
  email: string;
  display_name: string | null;
  avatar_url: string | null;
  role: UserRole;
  bio: string | null;
  target_license: string;
  exam_date: string | null;
  daily_goal_minutes: number;
  study_track: StudyTrack;
  region: Region | null;
  training_stage: string | null;
  current_subjects: string[];
  weekly_availability_hours: number;
  training_org: string | null;
  must_change_password: boolean;
  is_active: boolean;
  last_login: string | null;
  created_at: string;
  updated_at: string;
}

export interface Subject {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  license_type: LicenseType;
  icon: string | null;
  color: string;
  sort_order: number;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export interface Module {
  id: string;
  subject_id: string;
  name: string;
  slug: string;
  description: string | null;
  sort_order: number;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export interface Question {
  id: string;
  subject_id: string;
  module_id: string | null;
  question_text: string;
  question_type: QuestionType;
  difficulty: Difficulty;
  status: QuestionStatus;
  source: string | null;
  references: string | null;
  image_url: string | null;
  sort_order: number;
  is_free: boolean;
  version: number;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Answer {
  id: string;
  question_id: string;
  answer_text: string;
  is_correct: boolean;
  sort_order: number;
  created_at: string;
}

export interface Explanation {
  id: string;
  question_id: string;
  why_correct: string | null;
  why_incorrect: string | null;
  related_concepts: string | null;
  tips: string | null;
  references: string | null;
  is_free: boolean;
  upvotes: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Tag {
  id: string;
  name: string;
  slug: string;
  created_at: string;
}

export interface StudySession {
  id: string;
  user_id: string;
  subject_id: string | null;
  module_id: string | null;
  mode: StudyMode;
  total_questions: number;
  correct_answers: number;
  incorrect_answers: number;
  time_spent_seconds: number;
  score_percentage: number;
  question_ids: string[];
  completed: boolean;
  started_at: string;
  completed_at: string | null;
  created_at: string;
}

export interface Bookmark {
  id: string;
  user_id: string;
  question_id: string;
  notes: string | null;
  created_at: string;
}

export interface Flashcard {
  id: string;
  user_id: string;
  question_id: string | null;
  front: string;
  back: string;
  subject_id: string | null;
  srs_interval: number;
  srs_ease_factor: number;
  srs_repetitions: number;
  srs_next_review: string;
  last_reviewed: string | null;
  created_at: string;
  updated_at: string;
}

export interface Report {
  id: string;
  user_id: string;
  question_id: string | null;
  explanation_id: string | null;
  report_type: ReportType;
  description: string | null;
  status: ReportStatus;
  resolved_by: string | null;
  resolved_at: string | null;
  created_at: string;
}

export interface Activity {
  id: string;
  user_id: string;
  activity_type: ActivityType;
  description: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface StudyPlan {
  id: string;
  user_id: string;
  exam_date: string;
  subject_ids: string[];
  daily_minutes: number;
  plan_data: StudyPlanDay[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface StudyPlanDay {
  date: string;
  subject_id: string;
  subject_name: string;
  module_name: string;
  minutes: number;
  questions: number;
  completed: boolean;
}

export interface QuestionWithRelations extends Question {
  subject?: Subject;
  module?: Module;
  answers?: Answer[];
  explanations?: Explanation[];
  tags?: Tag[];
}

export interface SubjectWithStats extends Subject {
  module_count?: number;
  question_count?: number;
}

export interface ExamQuestionState {
  questionId: string;
  selectedAnswerIds: Set<string>;
  flagged: boolean;
  visited: boolean;
  answered: boolean;
}
