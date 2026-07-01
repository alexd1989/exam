import { useEffect, useState, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { Spinner, EmptyState, Badge, Modal, ProgressBar } from '../components/ui';
import { Icon, getSubjectIcon, type IconName } from '../components/Icons';
import type { Subject, Module, Question, Answer, Profile, Report, Tag } from '../types';

type AdminTab = 'overview' | 'questions' | 'users' | 'reports' | 'subjects';

type RoleFilter = 'all' | 'guest' | 'user' | 'premium' | 'moderator' | 'admin';

const ROLES: { value: RoleFilter; label: string }[] = [
  { value: 'all', label: 'All Roles' },
  { value: 'guest', label: 'Guest' },
  { value: 'user', label: 'User' },
  { value: 'premium', label: 'Premium' },
  { value: 'moderator', label: 'Moderator' },
  { value: 'admin', label: 'Admin' },
];

const ROLE_OPTIONS: { value: Profile['role']; label: string }[] = [
  { value: 'guest', label: 'Guest' },
  { value: 'user', label: 'User' },
  { value: 'premium', label: 'Premium' },
  { value: 'moderator', label: 'Moderator' },
  { value: 'admin', label: 'Admin' },
];

function roleBadgeVariant(role: Profile['role']): 'sky' | 'accent' | 'warning' | 'danger' | 'neutral' {
  switch (role) {
    case 'admin': return 'danger';
    case 'moderator': return 'warning';
    case 'premium': return 'sky';
    case 'user': return 'accent';
    default: return 'neutral';
  }
}

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function formatRelative(iso: string | null): string {
  if (!iso) return 'Never';
  const d = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)}w ago`;
  return formatDate(iso);
}

export function AdminPage() {
  const { user, profile, isStaff } = useAuth();
  const [tab, setTab] = useState<AdminTab>('overview');

  if (!user || !isStaff) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <EmptyState
          icon={<Icon name="Lock" size={40} />}
          title="Access Denied"
          description="You need moderator or admin privileges to access this panel."
        />
      </div>
    );
  }

  const tabs: { id: AdminTab; label: string; icon: IconName; adminOnly?: boolean }[] = [
    { id: 'overview', label: 'Overview', icon: 'BarChart3' },
    { id: 'questions', label: 'Questions', icon: 'BookOpen' },
    { id: 'subjects', label: 'Subjects & Modules', icon: 'Layers' },
    { id: 'users', label: 'Users', icon: 'Users', adminOnly: true },
    { id: 'reports', label: 'Reports', icon: 'Flag' },
  ];

  const visibleTabs = tabs.filter(t => !t.adminOnly || profile?.role === 'admin');

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-6 py-6 lg:py-8 bg-cockpit-950 min-h-screen">
      {/* Header */}
      <div className="panel mb-6">
        <div className="panel-body flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-sky-500/10 border border-sky-500/20 flex items-center justify-center">
            <Icon name="Settings" size={22} className="text-sky-400" />
          </div>
          <div className="flex-1">
            <h1 className="heading-1">Admin Panel</h1>
            <p className="text-sm text-cockpit-400">Manage questions, users, and platform content</p>
          </div>
          <Badge variant={roleBadgeVariant(profile?.role ?? 'user')}>{profile?.role}</Badge>
        </div>
      </div>

      {/* Tabs */}
      <div className="panel mb-6">
        <div className="panel-body flex flex-wrap gap-1">
          {visibleTabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                tab === t.id
                  ? 'bg-sky-500/10 text-sky-400 border border-sky-500/20'
                  : 'text-cockpit-400 hover:text-white hover:bg-cockpit-800/50 border border-transparent'
              }`}
            >
              <Icon name={t.icon} size={16} />
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'overview' && <OverviewTab />}
      {tab === 'questions' && <QuestionsTab />}
      {tab === 'subjects' && <SubjectsTab />}
      {tab === 'users' && profile?.role === 'admin' && <UsersTab />}
      {tab === 'reports' && <ReportsTab />}
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────── */
/* Overview / Analytics                                                       */
/* ────────────────────────────────────────────────────────────────────────── */

type OverviewStats = {
  totalUsers: number;
  activeUsers7d: number;
  totalQuestions: number;
  openReports: number;
  publishedQuestions: number;
  draftQuestions: number;
  avgScore: number;
  totalSessions: number;
  questionsBySubject: { subject: Subject; count: number }[];
  userGrowth: { date: string; count: number }[];
};

function OverviewTab() {
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
      const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();

      const [
        usersRes, activeRes, qRes, repRes, pubRes, draftRes,
        subjectsRes, sessionsRes, growthRes,
      ] = await Promise.all([
        supabase.from('profiles').select('*', { count: 'exact', head: true }),
        supabase.from('profiles').select('*', { count: 'exact', head: true }).gte('last_login', sevenDaysAgo),
        supabase.from('questions').select('*', { count: 'exact', head: true }),
        supabase.from('reports').select('*', { count: 'exact', head: true }).eq('status', 'open'),
        supabase.from('questions').select('*', { count: 'exact', head: true }).eq('status', 'published'),
        supabase.from('questions').select('*', { count: 'exact', head: true }).eq('status', 'draft'),
        supabase.from('subjects').select('*').order('sort_order'),
        supabase.from('study_sessions').select('score_percentage'),
        supabase.from('profiles').select('created_at').gte('created_at', fourteenDaysAgo).order('created_at', { ascending: true }),
      ]);

      // Questions by subject
      const subjects = (subjectsRes.data ?? []) as Subject[];
      const subjectCounts = await Promise.all(
        subjects.map(async (s) => {
          const { count } = await supabase
            .from('questions')
            .select('*', { count: 'exact', head: true })
            .eq('subject_id', s.id);
          return { subject: s, count: count ?? 0 };
        })
      );
      const questionsBySubject = subjectCounts
        .filter((c) => c.count > 0)
        .sort((a, b) => b.count - a.count);

      // Average score
      const sessions = (sessionsRes.data ?? []) as { score_percentage: number }[];
      const avgScore = sessions.length > 0
        ? Math.round(sessions.reduce((sum, s) => sum + (s.score_percentage || 0), 0) / sessions.length)
        : 0;

      // User growth (last 14 days)
      const growthRaw = (growthRes.data ?? []) as { created_at: string }[];
      const growthMap = new Map<string, number>();
      for (let i = 13; i >= 0; i--) {
        const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
        const key = d.toISOString().slice(0, 10);
        growthMap.set(key, 0);
      }
      for (const g of growthRaw) {
        const key = g.created_at.slice(0, 10);
        if (growthMap.has(key)) growthMap.set(key, (growthMap.get(key) ?? 0) + 1);
      }
      const userGrowth = Array.from(growthMap.entries()).map(([date, count]) => ({ date, count }));

      setStats({
        totalUsers: usersRes.count ?? 0,
        activeUsers7d: activeRes.count ?? 0,
        totalQuestions: qRes.count ?? 0,
        openReports: repRes.count ?? 0,
        publishedQuestions: pubRes.count ?? 0,
        draftQuestions: draftRes.count ?? 0,
        avgScore,
        totalSessions: sessions.length,
        questionsBySubject,
        userGrowth,
      });
      setLoading(false);
    })();
  }, []);

  if (loading || !stats) return <Spinner size="lg" />;

  const maxSubjectCount = Math.max(...stats.questionsBySubject.map((s) => s.count), 1);
  const maxGrowth = Math.max(...stats.userGrowth.map((g) => g.count), 1);

  return (
    <div className="space-y-6">
      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile
          label="Total Users"
          value={stats.totalUsers}
          icon="Users"
          color="sky"
        />
        <StatTile
          label="Active (7d)"
          value={stats.activeUsers7d}
          icon="Activity"
          color="accent"
          subline={`${stats.totalUsers > 0 ? Math.round((stats.activeUsers7d / stats.totalUsers) * 100) : 0}% of total`}
        />
        <StatTile
          label="Total Questions"
          value={stats.totalQuestions}
          icon="BookOpen"
          color="warning"
          subline={`${stats.publishedQuestions} published · ${stats.draftQuestions} drafts`}
        />
        <StatTile
          label="Open Reports"
          value={stats.openReports}
          icon="Flag"
          color="danger"
        />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Questions by subject */}
        <div className="panel">
          <div className="panel-header">
            <h2 className="heading-2">Questions by Subject</h2>
            <Badge variant="neutral">{stats.questionsBySubject.length} subjects</Badge>
          </div>
          <div className="panel-body space-y-3">
            {stats.questionsBySubject.length === 0 ? (
              <EmptyState icon={<Icon name="BarChart3" size={28} />} title="No data" description="No questions have been categorized yet." />
            ) : (
              stats.questionsBySubject.map(({ subject, count }) => (
                <div key={subject.id}>
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2">
                      <div
                        className="w-7 h-7 rounded-md flex items-center justify-center flex-shrink-0"
                        style={{ backgroundColor: `${subject.color}15`, color: subject.color }}
                      >
                        <Icon name={getSubjectIcon(subject.icon)} size={14} />
                      </div>
                      <span className="text-sm text-white font-medium">{subject.name}</span>
                    </div>
                    <span className="text-sm font-bold text-cockpit-200 tabular-nums">{count}</span>
                  </div>
                  <ProgressBar value={count} max={maxSubjectCount} color="sky" size="sm" />
                </div>
              ))
            )}
          </div>
        </div>

        {/* Average score + completion */}
        <div className="panel">
          <div className="panel-header">
            <h2 className="heading-2">Performance</h2>
            <Badge variant="accent">{stats.totalSessions} sessions</Badge>
          </div>
          <div className="panel-body space-y-5">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="label">Average Score</span>
                <span className="text-2xl font-bold text-white tabular-nums">{stats.avgScore}%</span>
              </div>
              <ProgressBar value={stats.avgScore} max={100} color={stats.avgScore >= 75 ? 'accent' : stats.avgScore >= 50 ? 'warning' : 'danger'} size="lg" />
              <div className="flex justify-between mt-1.5 text-xs text-cockpit-500">
                <span>0%</span>
                <span>50%</span>
                <span>100%</span>
              </div>
            </div>

            <div className="pt-4 border-t border-cockpit-800">
              <div className="flex items-center justify-between mb-2">
                <span className="label">Published vs Drafts</span>
              </div>
              <div className="flex items-center gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <Icon name="CheckCircle2" size={14} className="text-accent-400" />
                    <span className="text-sm text-cockpit-300">Published</span>
                    <span className="text-sm font-bold text-accent-400 ml-auto tabular-nums">{stats.publishedQuestions}</span>
                  </div>
                  <ProgressBar value={stats.publishedQuestions} max={Math.max(stats.totalQuestions, 1)} color="accent" size="sm" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <Icon name="FileText" size={14} className="text-warning-400" />
                    <span className="text-sm text-cockpit-300">Drafts</span>
                    <span className="text-sm font-bold text-warning-400 ml-auto tabular-nums">{stats.draftQuestions}</span>
                  </div>
                  <ProgressBar value={stats.draftQuestions} max={Math.max(stats.totalQuestions, 1)} color="warning" size="sm" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* User growth */}
      <div className="panel">
        <div className="panel-header">
          <h2 className="heading-2">User Growth</h2>
          <Badge variant="sky">Last 14 days</Badge>
        </div>
        <div className="panel-body">
          {stats.userGrowth.every((g) => g.count === 0) ? (
            <EmptyState icon={<Icon name="TrendingUp" size={28} />} title="No new users" description="No user registrations in the last 14 days." />
          ) : (
            <div className="flex items-end gap-1.5 h-40">
              {stats.userGrowth.map((g) => {
                const heightPct = maxGrowth > 0 ? (g.count / maxGrowth) * 100 : 0;
                const d = new Date(g.date);
                return (
                  <div key={g.date} className="flex-1 flex flex-col items-center gap-1 group">
                    <span className="text-xs font-bold text-white tabular-nums opacity-0 group-hover:opacity-100 transition-opacity">
                      {g.count}
                    </span>
                    <div
                      className="w-full rounded-t bg-sky-500/60 hover:bg-sky-400 transition-colors min-h-[4px]"
                      style={{ height: `${Math.max(heightPct, g.count > 0 ? 8 : 2)}%` }}
                      title={`${formatDate(g.date)}: ${g.count} new users`}
                    />
                    <span className="text-[10px] text-cockpit-500 tabular-nums">
                      {d.getDate()}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatTile({ label, value, icon, color, subline }: {
  label: string;
  value: number;
  icon: IconName;
  color: 'sky' | 'accent' | 'warning' | 'danger';
  subline?: string;
}) {
  const colors: Record<string, string> = {
    sky: 'text-sky-400 bg-sky-500/10 border-sky-500/20',
    accent: 'text-accent-400 bg-accent-500/10 border-accent-500/20',
    warning: 'text-warning-400 bg-warning-500/10 border-warning-500/20',
    danger: 'text-danger-400 bg-danger-500/10 border-danger-500/20',
  };
  return (
    <div className="panel">
      <div className="panel-body">
        <div className="flex items-start justify-between mb-3">
          <span className="label">{label}</span>
          <div className={`w-9 h-9 rounded-lg flex items-center justify-center border ${colors[color]}`}>
            <Icon name={icon} size={18} />
          </div>
        </div>
        <div className="text-3xl font-bold text-white tabular-nums">{value.toLocaleString()}</div>
        {subline && <div className="text-xs text-cockpit-500 mt-1">{subline}</div>}
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────── */
/* Questions Tab                                                              */
/* ────────────────────────────────────────────────────────────────────────── */

function QuestionsTab() {
  const [loading, setLoading] = useState(true);
  const [questions, setQuestions] = useState<(Question & { subject: Subject })[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [modules, setModules] = useState<Module[]>([]);
  const [, setTags] = useState<Tag[]>([]);
  const [editing, setEditing] = useState<Question | null>(null);
  const [showEditor, setShowEditor] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'draft' | 'published' | 'archived'>('all');

  async function loadQuestions() {
    setLoading(true);
    const { data } = await supabase
      .from('questions')
      .select('*, subject:subjects(*)')
      .order('created_at', { ascending: false })
      .limit(100);
    if (data) setQuestions(data as (Question & { subject: Subject })[]);
    setLoading(false);
  }

  useEffect(() => {
    (async () => {
      await loadQuestions();
      const [subRes, modRes, tagRes] = await Promise.all([
        supabase.from('subjects').select('*').order('sort_order'),
        supabase.from('modules').select('*').order('sort_order'),
        supabase.from('tags').select('*').order('name'),
      ]);
      if (subRes.data) setSubjects(subRes.data as Subject[]);
      if (modRes.data) setModules(modRes.data as Module[]);
      if (tagRes.data) setTags(tagRes.data as Tag[]);
    })();
  }, []);

  const filtered = useMemo(() => {
    return questions.filter((q) => {
      if (statusFilter !== 'all' && q.status !== statusFilter) return false;
      if (search.trim() && !q.question_text.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [questions, search, statusFilter]);

  if (loading) return <Spinner size="lg" />;

  return (
    <div className="space-y-4">
      <div className="panel">
        <div className="panel-header">
          <div className="flex items-center gap-3">
            <h2 className="heading-2">Questions</h2>
            <Badge variant="neutral">{questions.length}</Badge>
          </div>
          <button onClick={() => { setEditing(null); setShowEditor(true); }} className="btn-primary flex items-center gap-2">
            <Icon name="Plus" size={18} />
            Add Question
          </button>
        </div>
        <div className="panel-body">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Icon name="Search" size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-cockpit-500" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="input-field pl-10"
                placeholder="Search questions..."
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'draft' | 'published' | 'archived')}
              className="input-field w-auto"
            >
              <option value="all">All Statuses</option>
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </select>
          </div>
        </div>
      </div>

      <div className="panel">
        {filtered.length === 0 ? (
          <EmptyState icon={<Icon name="BookOpen" size={32} />} title="No questions found" description="Try adjusting your filters or create a new question." />
        ) : (
          <div>
            {/* Table header */}
            <div className="data-row !hover:bg-transparent !border-b-cockpit-800">
              <div className="flex-1 min-w-0">
                <span className="label">Question</span>
              </div>
              <div className="w-32 hidden md:block"><span className="label">Subject</span></div>
              <div className="w-24 hidden sm:block"><span className="label">Difficulty</span></div>
              <div className="w-24"><span className="label">Status</span></div>
              <div className="w-20 text-right"><span className="label">Actions</span></div>
            </div>
            {filtered.map((q) => (
              <div key={q.id} className="data-row">
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-white line-clamp-1">{q.question_text}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xs text-cockpit-500 md:hidden">{q.subject?.name}</span>
                    <Badge variant="neutral">{q.question_type}</Badge>
                  </div>
                </div>
                <div className="w-32 hidden md:block">
                  <span className="text-sm text-cockpit-300">{q.subject?.name ?? '—'}</span>
                </div>
                <div className="w-24 hidden sm:block">
                  <Badge variant={q.difficulty === 'easy' ? 'accent' : q.difficulty === 'hard' ? 'danger' : 'warning'}>
                    {q.difficulty}
                  </Badge>
                </div>
                <div className="w-24">
                  <Badge variant={q.status === 'published' ? 'accent' : q.status === 'draft' ? 'warning' : 'neutral'}>
                    {q.status}
                  </Badge>
                </div>
                <div className="w-20 flex justify-end gap-1">
                  <button onClick={() => { setEditing(q); setShowEditor(true); }} className="btn-ghost !px-2 !py-1.5" title="Edit question">
                    <Icon name="Edit" size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showEditor && (
        <QuestionEditor
          question={editing}
          subjects={subjects}
          modules={modules}
          onClose={() => { setShowEditor(false); setEditing(null); }}
          onSaved={() => { loadQuestions(); setShowEditor(false); setEditing(null); }}
        />
      )}
    </div>
  );
}

function QuestionEditor({ question, subjects, modules, onClose, onSaved }: {
  question: Question | null;
  subjects: Subject[];
  modules: Module[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const { user } = useAuth();
  const [saving, setSaving] = useState(false);
  const [questionText, setQuestionText] = useState(question?.question_text || '');
  const [subjectId, setSubjectId] = useState(question?.subject_id || '');
  const [moduleId, setModuleId] = useState(question?.module_id || '');
  const [difficulty, setDifficulty] = useState(question?.difficulty || 'medium');
  const [questionType, setQuestionType] = useState(question?.question_type || 'single');
  const [status, setStatus] = useState(question?.status || 'draft');
  const [source, setSource] = useState(question?.source || '');
  const [references, setReferences] = useState(question?.references || '');
  const [isFree, setIsFree] = useState(question?.is_free || false);
  const [answers, setAnswers] = useState<Answer[]>(question ? [] : [
    { id: '', question_id: '', answer_text: '', is_correct: false, sort_order: 0, created_at: '' },
    { id: '', question_id: '', answer_text: '', is_correct: false, sort_order: 1, created_at: '' },
    { id: '', question_id: '', answer_text: '', is_correct: false, sort_order: 2, created_at: '' },
    { id: '', question_id: '', answer_text: '', is_correct: false, sort_order: 3, created_at: '' },
  ]);
  const [explanation, setExplanation] = useState({
    why_correct: '',
    why_incorrect: '',
    tips: '',
    references: '',
  });

  useEffect(() => {
    if (question) {
      (async () => {
        const [ansRes, explRes] = await Promise.all([
          supabase.from('answers').select('*').eq('question_id', question.id).order('sort_order'),
          supabase.from('explanations').select('*').eq('question_id', question.id).maybeSingle(),
        ]);
        if (ansRes.data && ansRes.data.length > 0) setAnswers(ansRes.data as Answer[]);
        if (explRes.data) setExplanation({
          why_correct: explRes.data.why_correct || '',
          why_incorrect: explRes.data.why_incorrect || '',
          tips: explRes.data.tips || '',
          references: explRes.data.references || '',
        });
      })();
    }
  }, [question]);

  const filteredModules = modules.filter(m => m.subject_id === subjectId);

  function updateAnswer(index: number, field: keyof Answer, value: string | boolean) {
    setAnswers(prev => prev.map((a, i) => i === index ? { ...a, [field]: value } : a));
  }

  function addAnswer() {
    setAnswers(prev => [...prev, { id: '', question_id: '', answer_text: '', is_correct: false, sort_order: prev.length, created_at: '' }]);
  }

  function removeAnswer(index: number) {
    setAnswers(prev => prev.filter((_, i) => i !== index));
  }

  async function save() {
    if (!user || !questionText.trim() || !subjectId || answers.filter(a => a.answer_text.trim()).length < 2) return;
    setSaving(true);

    const qData = {
      subject_id: subjectId,
      module_id: moduleId || null,
      question_text: questionText,
      question_type: questionType,
      difficulty,
      status,
      source: source || null,
      references: references || null,
      is_free: isFree,
      updated_by: user.id,
    };

    let questionId = question?.id;

    if (question) {
      await supabase.from('questions').update({ ...qData, version: question.version + 1 }).eq('id', question.id);
    } else {
      const { data } = await supabase.from('questions').insert({ ...qData, created_by: user.id }).select('*').single();
      if (data) questionId = (data as Question).id;
    }

    if (questionId) {
      if (question) await supabase.from('answers').delete().eq('question_id', questionId);
      const validAnswers = answers.filter(a => a.answer_text.trim());
      if (validAnswers.length > 0) {
        await supabase.from('answers').insert(validAnswers.map((a, i) => ({
          question_id: questionId,
          answer_text: a.answer_text,
          is_correct: a.is_correct,
          sort_order: i,
        })));
      }

      if (question) await supabase.from('explanations').delete().eq('question_id', questionId);
      if (explanation.why_correct || explanation.why_incorrect || explanation.tips) {
        await supabase.from('explanations').insert({
          question_id: questionId,
          why_correct: explanation.why_correct || null,
          why_incorrect: explanation.why_incorrect || null,
          tips: explanation.tips || null,
          references: explanation.references || null,
          is_free: isFree,
          created_by: user.id,
        });
      }
    }

    setSaving(false);
    onSaved();
  }

  return (
    <Modal open={true} onClose={onClose} title={question ? 'Edit Question' : 'Create Question'} size="xl">
      <div className="space-y-4">
        {/* Question text */}
        <div>
          <label className="label block mb-1.5">Question Text</label>
          <textarea value={questionText} onChange={(e) => setQuestionText(e.target.value)} rows={3} className="input-field resize-none" placeholder="Enter the question..." />
        </div>

        {/* Metadata */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label block mb-1.5">Subject</label>
            <select value={subjectId} onChange={(e) => { setSubjectId(e.target.value); setModuleId(''); }} className="input-field">
              <option value="">Select subject...</option>
              {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label block mb-1.5">Module</label>
            <select value={moduleId} onChange={(e) => setModuleId(e.target.value)} className="input-field" disabled={!subjectId}>
              <option value="">Select module...</option>
              {filteredModules.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label block mb-1.5">Difficulty</label>
            <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as 'easy' | 'medium' | 'hard')} className="input-field">
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>
          <div>
            <label className="label block mb-1.5">Type</label>
            <select value={questionType} onChange={(e) => setQuestionType(e.target.value as 'single' | 'multiple' | 'image' | 'calculation' | 'diagram')} className="input-field">
              <option value="single">Single Answer</option>
              <option value="multiple">Multiple Answer</option>
              <option value="image">Image-based</option>
              <option value="calculation">Calculation</option>
              <option value="diagram">Diagram</option>
            </select>
          </div>
          <div>
            <label className="label block mb-1.5">Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value as 'draft' | 'published' | 'archived')} className="input-field">
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </select>
          </div>
          <div>
            <label className="label block mb-1.5">Source</label>
            <input value={source} onChange={(e) => setSource(e.target.value)} className="input-field" placeholder="EASA ATPL" />
          </div>
        </div>

        <div>
          <label className="label block mb-1.5">References</label>
          <input value={references} onChange={(e) => setReferences(e.target.value)} className="input-field" placeholder="ICAO Annex 3" />
        </div>

        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={isFree} onChange={(e) => setIsFree(e.target.checked)} className="w-4 h-4 rounded accent-sky-500" />
            <span className="text-sm text-cockpit-300">Free question (available to guests)</span>
          </label>
        </div>

        {/* Answers */}
        <div className="panel">
          <div className="panel-header">
            <span className="label">Answers</span>
            <button onClick={addAnswer} className="btn-ghost text-xs flex items-center gap-1 !px-2 !py-1">
              <Icon name="Plus" size={14} /> Add Answer
            </button>
          </div>
          <div className="panel-body space-y-2">
            {answers.map((a, i) => (
              <div key={i} className="flex items-center gap-2">
                <button
                  onClick={() => updateAnswer(i, 'is_correct', !a.is_correct)}
                  className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors ${
                    a.is_correct ? 'bg-accent-500/20 text-accent-400 border border-accent-500/40' : 'bg-cockpit-800 text-cockpit-500 border border-cockpit-700'
                  }`}
                >
                  {a.is_correct ? <Icon name="Check" size={16} /> : <Icon name="CircleDot" size={16} />}
                </button>
                <input
                  value={a.answer_text}
                  onChange={(e) => updateAnswer(i, 'answer_text', e.target.value)}
                  className="input-field flex-1"
                  placeholder={`Answer ${i + 1}`}
                />
                {answers.length > 2 && (
                  <button onClick={() => removeAnswer(i)} className="text-cockpit-500 hover:text-danger-400 transition-colors">
                    <Icon name="Trash2" size={16} />
                  </button>
                )}
              </div>
            ))}
            <p className="text-xs text-cockpit-500 mt-2">Click the circle to mark an answer as correct</p>
          </div>
        </div>

        {/* Explanation */}
        <div className="panel">
          <div className="panel-header">
            <span className="label">Explanation</span>
          </div>
          <div className="panel-body space-y-2">
            <input value={explanation.why_correct} onChange={(e) => setExplanation({ ...explanation, why_correct: e.target.value })} className="input-field" placeholder="Why the correct answer is right..." />
            <input value={explanation.why_incorrect} onChange={(e) => setExplanation({ ...explanation, why_incorrect: e.target.value })} className="input-field" placeholder="Why other answers are wrong..." />
            <input value={explanation.tips} onChange={(e) => setExplanation({ ...explanation, tips: e.target.value })} className="input-field" placeholder="Memory aids and tips..." />
            <input value={explanation.references} onChange={(e) => setExplanation({ ...explanation, references: e.target.value })} className="input-field" placeholder="References (e.g., ICAO Annex 3)..." />
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-2 pt-4 border-t border-cockpit-800">
          <button onClick={onClose} className="btn-secondary">Cancel</button>
          <button onClick={save} disabled={saving || !questionText.trim() || !subjectId} className="btn-primary flex items-center gap-2">
            {saving ? <Spinner size="sm" /> : <Icon name="Save" size={18} />}
            {question ? 'Save Changes' : 'Create Question'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/* ────────────────────────────────────────────────────────────────────────── */
/* Subjects Tab                                                               */
/* ────────────────────────────────────────────────────────────────────────── */

function SubjectsTab() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [modules, setModules] = useState<Module[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newLicense, setNewLicense] = useState('ATPL');
  const [newIcon, setNewIcon] = useState('BookOpen');

  async function loadData() {
    const [subRes, modRes] = await Promise.all([
      supabase.from('subjects').select('*').order('sort_order'),
      supabase.from('modules').select('*, subject:subjects(name)').order('sort_order'),
    ]);
    if (subRes.data) setSubjects(subRes.data as Subject[]);
    if (modRes.data) setModules(modRes.data as Module[]);
    setLoading(false);
  }

  useEffect(() => { loadData(); }, []);

  async function addSubject() {
    if (!newName.trim()) return;
    const slug = newName.toLowerCase().replace(/\s+/g, '-');
    await supabase.from('subjects').insert({
      name: newName,
      slug,
      description: newDesc,
      license_type: newLicense,
      icon: newIcon,
    });
    setShowAdd(false);
    setNewName('');
    setNewDesc('');
    loadData();
  }

  if (loading) return <Spinner size="lg" />;

  return (
    <div className="space-y-4">
      <div className="panel">
        <div className="panel-header">
          <div className="flex items-center gap-3">
            <h2 className="heading-2">Subjects & Modules</h2>
            <Badge variant="neutral">{subjects.length}</Badge>
          </div>
          <button onClick={() => setShowAdd(true)} className="btn-primary flex items-center gap-2">
            <Icon name="Plus" size={18} />
            Add Subject
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {subjects.map((s) => {
          const subjectModules = modules.filter(m => m.subject_id === s.id);
          return (
            <div key={s.id} className="panel">
              <div className="panel-body">
                <div className="flex items-start gap-3">
                  <div
                    className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
                    style={{ backgroundColor: `${s.color}15`, color: s.color }}
                  >
                    <Icon name={getSubjectIcon(s.icon)} size={20} />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-white">{s.name}</h3>
                      <Badge variant="neutral">{s.license_type}</Badge>
                      {!s.is_published && <Badge variant="warning">Unpublished</Badge>}
                    </div>
                    <p className="text-sm text-cockpit-400 mt-0.5">{s.description}</p>
                    {subjectModules.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {subjectModules.map(m => (
                          <span key={m.id} className="text-xs px-2 py-1 rounded-lg bg-cockpit-800 text-cockpit-300">{m.name}</span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Add Subject">
        <div className="space-y-4">
          <div>
            <label className="label block mb-1.5">Name</label>
            <input value={newName} onChange={(e) => setNewName(e.target.value)} className="input-field" placeholder="e.g., Operational Procedures" />
          </div>
          <div>
            <label className="label block mb-1.5">Description</label>
            <textarea value={newDesc} onChange={(e) => setNewDesc(e.target.value)} rows={2} className="input-field resize-none" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label block mb-1.5">License Type</label>
              <select value={newLicense} onChange={(e) => setNewLicense(e.target.value)} className="input-field">
                <option value="ATPL">ATPL</option>
                <option value="PPL">PPL</option>
                <option value="CPL">CPL</option>
                <option value="Cabin">Cabin Crew</option>
                <option value="Maintenance">Maintenance</option>
              </select>
            </div>
            <div>
              <label className="label block mb-1.5">Icon</label>
              <select value={newIcon} onChange={(e) => setNewIcon(e.target.value)} className="input-field">
                <option value="BookOpen">Book</option>
                <option value="Cloud">Cloud</option>
                <option value="Navigation">Navigation</option>
                <option value="Wind">Wind</option>
                <option value="Plane">Plane</option>
                <option value="HeartPulse">Health</option>
                <option value="Scale">Scale</option>
                <option value="Radio">Radio</option>
                <option value="Map">Map</option>
                <option value="Gauge">Gauge</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setShowAdd(false)} className="btn-secondary">Cancel</button>
            <button onClick={addSubject} disabled={!newName.trim()} className="btn-primary">Add Subject</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────── */
/* Users Tab (admin only)                                                     */
/* ────────────────────────────────────────────────────────────────────────── */

function UsersTab() {
  const [users, setUsers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [updating, setUpdating] = useState<string | null>(null);

  useEffect(() => {
    supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(200)
      .then(({ data }) => {
        if (data) setUsers(data as Profile[]);
        setLoading(false);
      });
  }, []);

  const filtered = useMemo(() => {
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (!u.email.toLowerCase().includes(q) && !(u.display_name ?? '').toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [users, search, roleFilter]);

  async function changeRole(userId: string, role: Profile['role']) {
    setUpdating(userId);
    await supabase.from('profiles').update({ role }).eq('id', userId);
    setUsers(prev => prev.map(u => u.id === userId ? { ...u, role } : u));
    setUpdating(null);
  }

  async function toggleActive(userId: string, currentActive: boolean) {
    setUpdating(userId);
    await supabase.from('profiles').update({ is_active: !currentActive }).eq('id', userId);
    setUsers(prev => prev.map(u => u.id === userId ? { ...u, is_active: !currentActive } : u));
    setUpdating(null);
  }

  if (loading) return <Spinner size="lg" />;

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="panel">
        <div className="panel-header">
          <div className="flex items-center gap-3">
            <h2 className="heading-2">Users</h2>
            <Badge variant="neutral">{users.length}</Badge>
            {filtered.length !== users.length && (
              <span className="text-xs text-cockpit-500">showing {filtered.length}</span>
            )}
          </div>
        </div>
        <div className="panel-body">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Icon name="Search" size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-cockpit-500" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="input-field pl-10"
                placeholder="Search by name or email..."
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as RoleFilter)}
              className="input-field w-auto"
            >
              {ROLES.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
            </select>
          </div>
        </div>
      </div>

      {/* Users table */}
      <div className="panel">
        {filtered.length === 0 ? (
          <EmptyState icon={<Icon name="Users" size={32} />} title="No users found" description="Try adjusting your search or filters." />
        ) : (
          <div>
            {/* Table header */}
            <div className="data-row !hover:bg-transparent !border-b-cockpit-800">
              <div className="flex-1 min-w-0"><span className="label">User</span></div>
              <div className="w-28 hidden lg:block"><span className="label">Track</span></div>
              <div className="w-28 hidden md:block"><span className="label">Joined</span></div>
              <div className="w-24 hidden lg:block"><span className="label">Last Login</span></div>
              <div className="w-28"><span className="label">Role</span></div>
              <div className="w-20"><span className="label">Status</span></div>
              <div className="w-24 text-right"><span className="label">Actions</span></div>
            </div>

            {filtered.map((u) => (
              <div key={u.id} className="data-row">
                {/* User (avatar + name + email) */}
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  {u.avatar_url ? (
                    <img src={u.avatar_url} alt="" className="w-9 h-9 rounded-full object-cover flex-shrink-0" />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-sky-500 to-sky-700 flex items-center justify-center text-white font-semibold text-sm flex-shrink-0">
                      {(u.display_name || u.email)[0].toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-white truncate">
                      {u.display_name || u.email.split('@')[0]}
                    </div>
                    <div className="text-xs text-cockpit-500 truncate">{u.email}</div>
                  </div>
                </div>

                {/* Track */}
                <div className="w-28 hidden lg:block">
                  <span className="text-sm text-cockpit-300">{u.study_track || '—'}</span>
                </div>

                {/* Joined */}
                <div className="w-28 hidden md:block">
                  <span className="text-sm text-cockpit-400 tabular-nums">{formatDate(u.created_at)}</span>
                </div>

                {/* Last Login */}
                <div className="w-24 hidden lg:block">
                  <span className="text-sm text-cockpit-400">{formatRelative(u.last_login)}</span>
                </div>

                {/* Role dropdown */}
                <div className="w-28">
                  <select
                    value={u.role}
                    onChange={(e) => changeRole(u.id, e.target.value as Profile['role'])}
                    disabled={updating === u.id}
                    className="input-field !py-1.5 !px-2 text-sm w-full"
                  >
                    {ROLE_OPTIONS.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
                  </select>
                </div>

                {/* Status */}
                <div className="w-20">
                  {u.is_active ? (
                    <Badge variant="accent">Active</Badge>
                  ) : (
                    <Badge variant="danger">Banned</Badge>
                  )}
                </div>

                {/* Actions */}
                <div className="w-24 flex justify-end gap-1">
                  {updating === u.id ? (
                    <Spinner size="sm" />
                  ) : (
                    <button
                      onClick={() => toggleActive(u.id, u.is_active)}
                      className={`btn-ghost !px-2 !py-1.5 ${u.is_active ? 'text-danger-400 hover:text-danger-300' : 'text-accent-400 hover:text-accent-300'}`}
                      title={u.is_active ? 'Deactivate / Ban user' : 'Reactivate user'}
                    >
                      <Icon name={u.is_active ? 'Shield' : 'CheckCircle2'} size={16} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────── */
/* Reports Tab                                                                */
/* ────────────────────────────────────────────────────────────────────────── */

function ReportsTab() {
  const [reports, setReports] = useState<(Report & { question: Question })[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'reviewing' | 'resolved' | 'rejected'>('all');

  useEffect(() => {
    supabase.from('reports').select('*, question:questions(*)').order('created_at', { ascending: false }).limit(50)
      .then(({ data }) => {
        if (data) setReports(data as (Report & { question: Question })[]);
        setLoading(false);
      });
  }, []);

  async function updateReportStatus(id: string, status: string) {
    await supabase.from('reports').update({ status, resolved_at: new Date().toISOString() }).eq('id', id);
    setReports(prev => prev.map(r => r.id === id ? { ...r, status: status as Report['status'] } : r));
  }

  const filtered = useMemo(() => {
    if (statusFilter === 'all') return reports;
    return reports.filter(r => r.status === statusFilter);
  }, [reports, statusFilter]);

  if (loading) return <Spinner size="lg" />;

  return (
    <div className="space-y-4">
      <div className="panel">
        <div className="panel-header">
          <div className="flex items-center gap-3">
            <h2 className="heading-2">Reports</h2>
            <Badge variant="neutral">{reports.length}</Badge>
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'open' | 'reviewing' | 'resolved' | 'rejected')}
            className="input-field w-auto"
          >
            <option value="all">All Statuses</option>
            <option value="open">Open</option>
            <option value="reviewing">Reviewing</option>
            <option value="resolved">Resolved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="panel">
          <EmptyState icon={<Icon name="Flag" size={32} />} title="No reports" description="User reports will appear here for review." />
        </div>
      ) : (
        <div className="panel">
          {filtered.map((r) => (
            <div key={r.id} className="data-row !flex-col !items-stretch !gap-0">
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Badge variant={r.status === 'open' ? 'danger' : r.status === 'resolved' ? 'accent' : r.status === 'rejected' ? 'neutral' : 'warning'}>
                    {r.status}
                  </Badge>
                  <Badge variant="warning">{r.report_type}</Badge>
                </div>
                <span className="text-xs text-cockpit-500 tabular-nums">{formatDate(r.created_at)}</span>
              </div>
              <p className="text-sm text-white mb-1">{r.description || 'No description provided'}</p>
              {r.question && (
                <p className="text-xs text-cockpit-400 line-clamp-1 mb-3">Question: {r.question.question_text}</p>
              )}
              {r.status === 'open' && (
                <div className="flex gap-2">
                  <button onClick={() => updateReportStatus(r.id, 'resolved')} className="btn-ghost text-xs text-accent-400 flex items-center gap-1 !px-2 !py-1">
                    <Icon name="Check" size={14} /> Resolve
                  </button>
                  <button onClick={() => updateReportStatus(r.id, 'rejected')} className="btn-ghost text-xs text-danger-400 flex items-center gap-1 !px-2 !py-1">
                    <Icon name="X" size={14} /> Reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
