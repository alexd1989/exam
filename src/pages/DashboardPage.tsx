import { useEffect, useState, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { Link } from '../context/RouterContext';
import { supabase } from '../lib/supabase';
import { Spinner, EmptyState, ProgressBar, Badge, StatCard } from '../components/ui';
import { Icon, getSubjectIcon, type IconName } from '../components/Icons';
import type { StudySession, Subject, Activity, Bookmark, StudyTrack, LicenseType } from '../types';

const TRACK_LABELS: Record<StudyTrack, string> = {
  PPL: 'PPL Student',
  CPL: 'CPL Student',
  ATPL: 'ATPL Student',
  CabinCrew: 'Cabin Crew Student',
};

const TRACK_TO_LICENSE: Record<StudyTrack, LicenseType> = {
  PPL: 'PPL',
  CPL: 'CPL',
  ATPL: 'ATPL',
  CabinCrew: 'Cabin',
};

interface TrackConfig {
  tagline: string;
  actions: { icon: IconName; title: string; description: string; to: string; color: string }[];
  emptyWeakTitle: string;
  emptyWeakDescription: string;
}

const TRACK_CONFIG: Record<StudyTrack, TrackConfig> = {
  PPL: {
    tagline: 'Private Pilot Licence training overview',
    actions: [
      { icon: 'GraduationCap', title: 'Learning Mode', description: 'Study with instant explanations per question', to: '/study/learning', color: 'text-sky-400' },
      { icon: 'Zap', title: 'Quick Quiz', description: '10 random questions to build confidence', to: '/study/quick_quiz', color: 'text-warning-400' },
      { icon: 'Target', title: 'Practice Weak Topics', description: 'Focus on areas that need improvement', to: '/study/weak_topic', color: 'text-danger-400' },
      { icon: 'Calendar', title: 'Set Up Study Plan', description: 'Plan your study schedule for your exam', to: '/planner', color: 'text-accent-400' },
    ],
    emptyWeakTitle: 'No weak areas identified yet',
    emptyWeakDescription: 'Complete some study sessions to see your weak areas here.',
  },
  CPL: {
    tagline: 'Commercial Pilot Licence training overview',
    actions: [
      { icon: 'BarChart3', title: 'Performance Analytics', description: 'Review your detailed performance breakdown', to: '/performance', color: 'text-sky-400' },
      { icon: 'Target', title: 'Practice Weak Topics', description: 'Targeted practice on your lowest-scoring areas', to: '/study/weak_topic', color: 'text-danger-400' },
      { icon: 'Zap', title: 'Quick Quiz', description: '10 random questions to stay sharp', to: '/study/quick_quiz', color: 'text-warning-400' },
      { icon: 'Calendar', title: 'Set Up Study Plan', description: 'Plan your study schedule for your exam', to: '/planner', color: 'text-accent-400' },
    ],
    emptyWeakTitle: 'No weak areas identified yet',
    emptyWeakDescription: 'Complete some study sessions to see your weak areas here.',
  },
  ATPL: {
    tagline: 'Airline Transport Pilot Licence training overview',
    actions: [
      { icon: 'ClipboardList', title: 'Exam Simulation', description: 'Full timed exam under real conditions', to: '/study/exam', color: 'text-danger-400' },
      { icon: 'Calendar', title: 'Advanced Study Planner', description: 'Schedule all 14 subjects to your exam date', to: '/planner', color: 'text-accent-400' },
      { icon: 'BarChart3', title: 'Detailed Analytics', description: 'Deep-dive into subject-level performance', to: '/performance', color: 'text-sky-400' },
      { icon: 'Target', title: 'Practice Weak Topics', description: 'Focus on areas that need improvement', to: '/study/weak_topic', color: 'text-warning-400' },
    ],
    emptyWeakTitle: 'No weak areas identified yet',
    emptyWeakDescription: 'Complete some study sessions to see your weak areas here.',
  },
  CabinCrew: {
    tagline: 'Cabin Crew safety & service training overview',
    actions: [
      { icon: 'Shield', title: 'Safety Modules', description: 'Review safety equipment and procedures', to: '/study/learning', color: 'text-sky-400' },
      { icon: 'AlertTriangle', title: 'Emergency Procedures', description: 'Drill emergency drills and checklists', to: '/study/quick_quiz', color: 'text-danger-400' },
      { icon: 'Users', title: 'CRM Training', description: 'Crew resource management scenarios', to: '/study/learning', color: 'text-accent-400' },
      { icon: 'Zap', title: 'Quick Quiz', description: '10 random questions to test your knowledge', to: '/study/quick_quiz', color: 'text-warning-400' },
    ],
    emptyWeakTitle: 'No weak areas identified yet',
    emptyWeakDescription: 'Complete some study sessions to see your weak areas here.',
  },
};

export function DashboardPage() {
  const { profile, user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      setLoading(true);

      const [sessionsRes, subjectsRes, activityRes, bookmarkRes] = await Promise.all([
        supabase.from('study_sessions').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(50),
        supabase.from('subjects').select('*').eq('is_published', true).order('sort_order'),
        supabase.from('activity').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(10),
        supabase.from('bookmarks').select('*, question:questions(*)').eq('user_id', user.id).order('created_at', { ascending: false }).limit(5),
      ]);

      if (sessionsRes.data) setSessions(sessionsRes.data as StudySession[]);
      if (subjectsRes.data) setSubjects(subjectsRes.data as Subject[]);
      if (activityRes.data) setActivities(activityRes.data as Activity[]);
      if (bookmarkRes.data) setBookmarks(bookmarkRes.data as Bookmark[]);

      setLoading(false);
    })();
  }, [user]);

  const studyTrack: StudyTrack = profile?.study_track ?? 'PPL';
  const trackConfig = TRACK_CONFIG[studyTrack];

  // Filter subjects by the user's study track
  const trackSubjects = useMemo(() => {
    const licenseType = TRACK_TO_LICENSE[studyTrack];
    return subjects.filter(s => s.license_type === licenseType);
  }, [subjects, studyTrack]);

  const stats = useMemo(() => {
    const completed = sessions.filter(s => s.completed);
    const totalQuestions = completed.reduce((sum, s) => sum + s.total_questions, 0);
    const totalCorrect = completed.reduce((sum, s) => sum + s.correct_answers, 0);
    const totalTime = completed.reduce((sum, s) => sum + s.time_spent_seconds, 0);
    const avgScore = completed.length > 0
      ? Math.round(completed.reduce((sum, s) => sum + Number(s.score_percentage), 0) / completed.length)
      : 0;
    const accuracy = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;

    // Streak calculation (count consecutive days with activity)
    const today = new Date();
    let streak = 0;
    const sessionDates = new Set(completed.map(s => new Date(s.completed_at || s.created_at).toDateString()));
    for (let i = 0; i < 365; i++) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      if (sessionDates.has(d.toDateString())) {
        streak++;
      } else if (i > 0) {
        break;
      }
    }

    // Subject performance
    const subjectPerf: Record<string, { total: number; correct: number; sessions: number }> = {};
    completed.forEach(s => {
      if (s.subject_id) {
        if (!subjectPerf[s.subject_id]) subjectPerf[s.subject_id] = { total: 0, correct: 0, sessions: 0 };
        subjectPerf[s.subject_id].total += s.total_questions;
        subjectPerf[s.subject_id].correct += s.correct_answers;
        subjectPerf[s.subject_id].sessions++;
      }
    });

    const weakSubjects = Object.entries(subjectPerf)
      .map(([id, p]) => ({
        subjectId: id,
        accuracy: Math.round((p.correct / p.total) * 100),
        total: p.total,
        sessions: p.sessions,
      }))
      .sort((a, b) => a.accuracy - b.accuracy)
      .slice(0, 3);

    // Readiness score (weighted combination of accuracy, completion, streak)
    const readiness = Math.min(100, Math.round(accuracy * 0.5 + Math.min(100, completed.length * 5) * 0.3 + Math.min(100, streak * 10) * 0.2));

    // Last 7 days performance
    const last7Days: { date: string; score: number; count: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const dayStr = d.toDateString();
      const daySessions = completed.filter(s => new Date(s.completed_at || s.created_at).toDateString() === dayStr);
      const dayAvg = daySessions.length > 0
        ? Math.round(daySessions.reduce((sum, s) => sum + Number(s.score_percentage), 0) / daySessions.length)
        : 0;
      last7Days.push({ date: dayStr, score: dayAvg, count: daySessions.length });
    }

    // Per-subject progress for track subjects
    const subjectProgress = trackSubjects.map(subject => {
      const perf = subjectPerf[subject.id];
      const accuracy = perf && perf.total > 0 ? Math.round((perf.correct / perf.total) * 100) : 0;
      const sessionCount = perf?.sessions ?? 0;
      return { subject, accuracy, sessionCount };
    });

    return {
      totalQuestions,
      totalCorrect,
      totalTime,
      avgScore,
      accuracy,
      streak,
      weakSubjects,
      readiness,
      last7Days,
      sessionCount: completed.length,
      subjectProgress,
    };
  }, [sessions, trackSubjects]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Spinner size="lg" />
      </div>
    );
  }

  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    if (h > 0) return `${h}h ${m}m`;
    return `${m}m`;
  };

  const displayName = profile?.display_name || profile?.email?.split('@')[0] || 'Student';

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-6 py-6 lg:py-8 bg-cockpit-950">
      {/* Header */}
      <div className="mb-6">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="heading-1">Welcome back, {displayName}</h1>
          <Badge variant="sky">
            <Icon name="Plane" size={12} />
            {TRACK_LABELS[studyTrack]}
          </Badge>
        </div>
        <div className="flex flex-wrap items-center gap-4 mt-2">
          <p className="text-sm text-cockpit-400">{trackConfig.tagline}</p>
          {profile?.region && (
            <span className="text-xs text-cockpit-500 flex items-center gap-1">
              <Icon name="Navigation" size={12} />
              {profile.region}
            </span>
          )}
        </div>
      </div>

      {/* Top stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <StatCard label="Readiness" value={`${stats.readiness}%`} icon={<Icon name="Target" size={18} />} color="sky" />
        <StatCard label="Streak" value={`${stats.streak}d`} icon={<Icon name="Flame" size={18} />} color="warning" />
        <StatCard label="Questions" value={stats.totalQuestions} icon={<Icon name="BookOpen" size={18} />} color="accent" />
        <StatCard label="Avg. Score" value={`${stats.avgScore}%`} icon={<Icon name="TrendingUp" size={18} />} color="sky" />
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        {/* Performance graph */}
        <div className="panel lg:col-span-2">
          <div className="panel-header">
            <div>
              <span className="label">Performance</span>
              <h2 className="heading-2 mt-0.5">Last 7 Days</h2>
            </div>
            <Link to="/performance" className="text-sm text-sky-400 hover:text-sky-300 flex items-center gap-1">
              Details <Icon name="ArrowRight" size={14} />
            </Link>
          </div>
          <div className="panel-body">
            <PerformanceChart data={stats.last7Days} />
          </div>
        </div>

        {/* Readiness gauge */}
        <div className="panel">
          <div className="panel-header">
            <div>
              <span className="label">Exam Readiness</span>
              <h2 className="heading-2 mt-0.5">Based on performance</h2>
            </div>
          </div>
          <div className="panel-body">
            <ReadinessGauge value={stats.readiness} />
            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-cockpit-400">Accuracy</span>
                <span className="text-white font-medium">{stats.accuracy}%</span>
              </div>
              <ProgressBar value={stats.accuracy} color={stats.accuracy >= 75 ? 'accent' : stats.accuracy >= 50 ? 'warning' : 'danger'} size="sm" />
              <div className="flex items-center justify-between text-sm pt-2">
                <span className="text-cockpit-400">Time Studied</span>
                <span className="text-white font-medium">{formatTime(stats.totalTime)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Track subjects & Recommended actions */}
      <div className="grid lg:grid-cols-3 gap-4 mt-4">
        {/* Track subjects */}
        <div className="panel lg:col-span-2">
          <div className="panel-header">
            <div>
              <span className="label">{TRACK_LABELS[studyTrack].replace(' Student', '')} Subjects</span>
              <h2 className="heading-2 mt-0.5">Subject Progress</h2>
            </div>
            <Badge variant="neutral">{trackSubjects.length} subjects</Badge>
          </div>
          <div className="panel-body p-0">
            {stats.subjectProgress.length > 0 ? (
              <div>
                {stats.subjectProgress.map(({ subject, accuracy, sessionCount }) => (
                  <Link key={subject.id} to={`/study/learning?subject=${subject.slug}`} className="block">
                    <div className="data-row">
                      <div
                        className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0"
                        style={{ backgroundColor: `${subject.color}15`, color: subject.color }}
                      >
                        <Icon name={getSubjectIcon(subject.icon)} size={18} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-white text-sm">{subject.name}</span>
                          <span className={`text-sm font-semibold ${accuracy >= 75 ? 'text-accent-400' : accuracy >= 50 ? 'text-warning-400' : accuracy > 0 ? 'text-danger-400' : 'text-cockpit-500'}`}>
                            {accuracy > 0 ? `${accuracy}%` : '—'}
                          </span>
                        </div>
                        <div className="mt-1.5">
                          <ProgressBar value={accuracy} color={accuracy >= 75 ? 'accent' : accuracy >= 50 ? 'warning' : 'danger'} size="sm" />
                        </div>
                        <div className="text-xs text-cockpit-500 mt-1">{sessionCount} session{sessionCount !== 1 ? 's' : ''}</div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<Icon name="BookOpen" size={32} />}
                title="No subjects available"
                description={`No ${TRACK_LABELS[studyTrack].replace(' Student', '')} subjects are published yet.`}
              />
            )}
          </div>
        </div>

        {/* Recommended actions */}
        <div className="panel">
          <div className="panel-header">
            <div>
              <span className="label">Recommended</span>
              <h2 className="heading-2 mt-0.5">Next Actions</h2>
            </div>
          </div>
          <div className="panel-body p-0">
            <div>
              {trackConfig.actions.map((action) => (
                <RecommendedAction key={action.title} icon={action.icon} title={action.title} description={action.description} to={action.to} color={action.color} />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Weak subjects & Recent activity */}
      <div className="grid lg:grid-cols-2 gap-4 mt-4">
        {/* Weak subjects */}
        <div className="panel">
          <div className="panel-header">
            <div>
              <span className="label">Focus Areas</span>
              <h2 className="heading-2 mt-0.5">Weak Subjects</h2>
            </div>
            {stats.weakSubjects.length > 0 && (
              <Badge variant="warning"><Icon name="AlertCircle" size={12} /> Focus needed</Badge>
            )}
          </div>
          <div className="panel-body p-0">
            {stats.weakSubjects.length > 0 ? (
              <div>
                {stats.weakSubjects.map((ws) => {
                  const subject = subjects.find(s => s.id === ws.subjectId);
                  if (!subject) return null;
                  return (
                    <Link key={ws.subjectId} to={`/study/weak_topic?subject=${subject.slug}`} className="block">
                      <div className="data-row">
                        <div
                          className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0"
                          style={{ backgroundColor: `${subject.color}15`, color: subject.color }}
                        >
                          <Icon name={getSubjectIcon(subject.icon)} size={18} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="font-medium text-white text-sm">{subject.name}</div>
                          <div className="text-xs text-cockpit-500">{ws.sessions} sessions · {ws.total} questions</div>
                        </div>
                        <div className={`text-lg font-bold ${ws.accuracy < 50 ? 'text-danger-400' : 'text-warning-400'}`}>{ws.accuracy}%</div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                icon={<Icon name="Target" size={32} />}
                title={trackConfig.emptyWeakTitle}
                description={trackConfig.emptyWeakDescription}
              />
            )}
          </div>
        </div>

        {/* Recent activity */}
        <div className="panel">
          <div className="panel-header">
            <div>
              <span className="label">Activity Log</span>
              <h2 className="heading-2 mt-0.5">Recent Activity</h2>
            </div>
          </div>
          <div className="panel-body p-0">
            {activities.length > 0 ? (
              <div>
                {activities.map((a) => (
                  <div key={a.id} className="data-row">
                    <div className="w-8 h-8 rounded-lg bg-cockpit-800 flex items-center justify-center flex-shrink-0">
                      <Icon name={getActivityIcon(a.activity_type)} size={16} className="text-cockpit-300" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-white">{a.description || formatActivityType(a.activity_type)}</p>
                      <p className="text-xs text-cockpit-500 mt-0.5">{timeAgo(a.created_at)}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<Icon name="Activity" size={32} />}
                title="No recent activity"
                description="Start studying to see your activity here."
              />
            )}
          </div>
        </div>
      </div>

      {/* Saved questions */}
      <div className="panel mt-4">
        <div className="panel-header">
          <div>
            <span className="label">Bookmarks</span>
            <h2 className="heading-2 mt-0.5">Saved Questions</h2>
          </div>
          {bookmarks.length > 0 && (
            <Link to="/study/bookmarked" className="text-sm text-sky-400 hover:text-sky-300">
              View all
            </Link>
          )}
        </div>
        <div className="panel-body p-0">
          {bookmarks.length > 0 ? (
            <div>
              {bookmarks.map((b) => (
                <Link key={b.id} to={`/questions/${b.question_id}`} className="block">
                  <div className="data-row">
                    <Icon name="Bookmark" size={16} className="text-sky-400 flex-shrink-0" />
                    <p className="text-sm text-cockpit-200 line-clamp-1 flex-1 min-w-0">
                      {(b as any).question?.question_text || 'Question'}
                    </p>
                    <Icon name="ArrowRight" size={14} className="text-cockpit-600 flex-shrink-0" />
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<Icon name="Bookmark" size={32} />}
              title="No saved questions"
              description="Bookmark questions while studying to find them here."
            />
          )}
        </div>
      </div>
    </div>
  );
}

function PerformanceChart({ data }: { data: { date: string; score: number; count: number }[] }) {
  const maxScore = 100;

  return (
    <div className="relative h-36">
      <div className="absolute inset-0 flex items-end justify-around gap-2">
        {data.map((d, i) => (
          <div key={i} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
            <div className="text-xs text-cockpit-400 font-medium">{d.score > 0 ? `${d.score}%` : ''}</div>
            <div className="w-full max-w-[36px] bg-cockpit-800 rounded-t-md overflow-hidden flex-1 flex items-end" style={{ minHeight: '6px' }}>
              <div
                className={`w-full rounded-t-md transition-all duration-500 ${d.score >= 75 ? 'bg-accent-500' : d.score >= 50 ? 'bg-warning-500' : d.score > 0 ? 'bg-danger-500' : 'bg-cockpit-700'}`}
                style={{ height: `${(d.score / maxScore) * 100}%`, minHeight: d.count > 0 ? '4px' : '0' }}
              />
            </div>
            <div className="text-xs text-cockpit-500">
              {new Date(d.date).toLocaleDateString('en', { weekday: 'short' })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ReadinessGauge({ value }: { value: number }) {
  const radius = 60;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (value / 100) * circumference;
  const color = value >= 75 ? '#10b981' : value >= 50 ? '#f59e0b' : '#ef4444';

  return (
    <div className="flex items-center justify-center">
      <div className="relative w-36 h-36">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 140 140">
          <circle cx="70" cy="70" r={radius} fill="none" stroke="#384053" strokeWidth="8" />
          <circle
            cx="70" cy="70" r={radius} fill="none" stroke={color} strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-all duration-1000 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold text-white">{value}%</span>
          <span className="text-xs text-cockpit-400 mt-0.5">Ready</span>
        </div>
      </div>
    </div>
  );
}

function RecommendedAction({ icon, title, description, to, color }: { icon: IconName; title: string; description: string; to: string; color: string }) {
  return (
    <Link to={to} className="block">
      <div className="data-row group">
        <div className="w-9 h-9 rounded-lg bg-cockpit-800 flex items-center justify-center flex-shrink-0">
          <Icon name={icon} size={18} className={color} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="font-medium text-white text-sm">{title}</div>
          <div className="text-xs text-cockpit-500">{description}</div>
        </div>
        <Icon name="ArrowRight" size={16} className="text-cockpit-600 group-hover:text-cockpit-300 transition-colors flex-shrink-0" />
      </div>
    </Link>
  );
}

function getActivityIcon(type: string): IconName {
  const map: Record<string, IconName> = {
    study_session: 'GraduationCap',
    bookmark: 'Bookmark',
    flashcard: 'Layers',
    quiz_complete: 'Trophy',
    login: 'User',
    profile_update: 'Settings',
  };
  return map[type] ?? 'Activity';
}

function formatActivityType(type: string): string {
  return type.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

function timeAgo(date: string): string {
  const diff = Date.now() - new Date(date).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(date).toLocaleDateString();
}
