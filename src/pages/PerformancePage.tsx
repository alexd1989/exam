import { useEffect, useState, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { Card, StatCard, ProgressBar, EmptyState, Spinner } from '../components/ui';
import { Icon, getSubjectIcon, type IconName } from '../components/Icons';
import type { StudySession, Subject } from '../types';

export function PerformancePage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const [sessRes, subRes] = await Promise.all([
        supabase.from('study_sessions').select('*').eq('user_id', user.id).eq('completed', true).order('created_at', { ascending: false }).limit(100),
        supabase.from('subjects').select('*').eq('is_published', true).order('sort_order'),
      ]);
      if (sessRes.data) setSessions(sessRes.data as StudySession[]);
      if (subRes.data) setSubjects(subRes.data as Subject[]);
      setLoading(false);
    })();
  }, [user]);

  const stats = useMemo(() => {
    const totalQuestions = sessions.reduce((sum, s) => sum + s.total_questions, 0);
    const totalCorrect = sessions.reduce((sum, s) => sum + s.correct_answers, 0);
    const totalIncorrect = sessions.reduce((sum, s) => sum + s.incorrect_answers, 0);
    const totalTime = sessions.reduce((sum, s) => sum + s.time_spent_seconds, 0);
    const avgScore = sessions.length > 0 ? Math.round(sessions.reduce((sum, s) => sum + Number(s.score_percentage), 0) / sessions.length) : 0;
    const accuracy = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;

    // Subject performance
    const subjectPerf: Record<string, { total: number; correct: number; sessions: number; time: number }> = {};
    sessions.forEach(s => {
      if (s.subject_id) {
        if (!subjectPerf[s.subject_id]) subjectPerf[s.subject_id] = { total: 0, correct: 0, sessions: 0, time: 0 };
        subjectPerf[s.subject_id].total += s.total_questions;
        subjectPerf[s.subject_id].correct += s.correct_answers;
        subjectPerf[s.subject_id].sessions++;
        subjectPerf[s.subject_id].time += s.time_spent_seconds;
      }
    });

    const subjectStats = Object.entries(subjectPerf)
      .map(([id, p]) => ({
        subjectId: id,
        accuracy: Math.round((p.correct / p.total) * 100),
        total: p.total,
        correct: p.correct,
        sessions: p.sessions,
        time: p.time,
      }))
      .sort((a, b) => b.total - a.total);

    // Last 14 days
    const today = new Date();
    const last14Days: { date: string; score: number; count: number; questions: number }[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const dayStr = d.toDateString();
      const daySessions = sessions.filter(s => new Date(s.completed_at || s.created_at).toDateString() === dayStr);
      const avgScore = daySessions.length > 0 ? Math.round(daySessions.reduce((sum, s) => sum + Number(s.score_percentage), 0) / daySessions.length) : 0;
      const questions = daySessions.reduce((sum, s) => sum + s.total_questions, 0);
      last14Days.push({ date: dayStr, score: avgScore, count: daySessions.length, questions });
    }

    // Mode breakdown
    const modePerf: Record<string, { count: number; avgScore: number; total: number }> = {};
    sessions.forEach(s => {
      if (!modePerf[s.mode]) modePerf[s.mode] = { count: 0, avgScore: 0, total: 0 };
      modePerf[s.mode].count++;
      modePerf[s.mode].avgScore += Number(s.score_percentage);
      modePerf[s.mode].total += s.total_questions;
    });
    const modeStats = Object.entries(modePerf).map(([mode, p]) => ({
      mode,
      count: p.count,
      avgScore: Math.round(p.avgScore / p.count),
      total: p.total,
    }));

    return { totalQuestions, totalCorrect, totalIncorrect, totalTime, avgScore, accuracy, subjectStats, last14Days, modeStats };
  }, [sessions]);

  if (loading) {
    return <div className="flex items-center justify-center min-h-[60vh]"><Spinner size="lg" /></div>;
  }

  if (!user) {
    return <div className="max-w-4xl mx-auto px-4 py-8"><EmptyState icon={<Icon name="BarChart3" size={40} />} title="Sign in to view performance" description="Track your study progress and performance over time." /></div>;
  }

  if (sessions.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <EmptyState
          icon={<Icon name="BarChart3" size={40} />}
          title="No study data yet"
          description="Complete some study sessions to see your performance analytics here."
        />
      </div>
    );
  }

  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-6 py-6 lg:py-8">
      <div className="mb-8">
        <h1 className="text-2xl lg:text-3xl font-bold text-white">Performance Analytics</h1>
        <p className="mt-1 text-cockpit-400">Track your progress and identify areas for improvement</p>
      </div>

      {/* Top stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="Total Questions" value={stats.totalQuestions} icon={<Icon name="BookOpen" size={20} />} color="sky" />
        <StatCard label="Accuracy" value={`${stats.accuracy}%`} icon={<Icon name="Target" size={20} />} color="accent" />
        <StatCard label="Avg. Score" value={`${stats.avgScore}%`} icon={<Icon name="TrendingUp" size={20} />} color="warning" />
        <StatCard label="Time Studied" value={formatTime(stats.totalTime)} icon={<Icon name="Clock" size={20} />} color="sky" />
      </div>

      {/* Score trend */}
      <Card className="mb-6">
        <h2 className="text-lg font-semibold text-white mb-1">Score Trend (14 Days)</h2>
        <p className="text-sm text-cockpit-400 mb-6">Your average score per day</p>
        <div className="relative h-56">
          <div className="absolute inset-0 flex items-end justify-around gap-1">
            {stats.last14Days.map((d, i) => (
              <div key={i} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                <div className="text-[10px] text-cockpit-400 font-medium">{d.score || ''}</div>
                <div className="w-full max-w-[24px] bg-cockpit-800 rounded-t-lg overflow-hidden flex-1 flex items-end">
                  <div
                    className={`w-full rounded-t-lg transition-all duration-500 ${d.score >= 75 ? 'bg-accent-500' : d.score >= 50 ? 'bg-warning-500' : d.score > 0 ? 'bg-danger-500' : 'bg-cockpit-700'}`}
                    style={{ height: `${d.score}%`, minHeight: d.count > 0 ? '4px' : '0' }}
                  />
                </div>
                <div className="text-[10px] text-cockpit-500">
                  {new Date(d.date).toLocaleDateString('en', { day: 'numeric' })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </Card>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Subject performance */}
        <Card>
          <h2 className="text-lg font-semibold text-white mb-4">Subject Performance</h2>
          <div className="space-y-3">
            {stats.subjectStats.map((ss) => {
              const subject = subjects.find(s => s.id === ss.subjectId);
              if (!subject) return null;
              return (
                <div key={ss.subjectId}>
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2">
                      <div
                        className="w-7 h-7 rounded-lg flex items-center justify-center"
                        style={{ backgroundColor: `${subject.color}15`, color: subject.color }}
                      >
                        <Icon name={getSubjectIcon(subject.icon)} size={14} />
                      </div>
                      <span className="text-sm font-medium text-white">{subject.name}</span>
                    </div>
                    <span className={`text-sm font-bold ${ss.accuracy >= 75 ? 'text-accent-400' : ss.accuracy >= 50 ? 'text-warning-400' : 'text-danger-400'}`}>
                      {ss.accuracy}%
                    </span>
                  </div>
                  <ProgressBar
                    value={ss.accuracy}
                    color={ss.accuracy >= 75 ? 'accent' : ss.accuracy >= 50 ? 'warning' : 'danger'}
                    size="sm"
                  />
                  <div className="flex items-center gap-3 mt-1 text-xs text-cockpit-500">
                    <span>{ss.sessions} sessions</span>
                    <span>{ss.total} questions</span>
                    <span>{formatTime(ss.time)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        {/* Mode breakdown */}
        <Card>
          <h2 className="text-lg font-semibold text-white mb-4">Study Mode Breakdown</h2>
          <div className="space-y-3">
            {stats.modeStats.map((ms) => {
              const modeIcons: Record<string, IconName> = {
                learning: 'GraduationCap',
                exam: 'ClipboardList',
                quick_quiz: 'Zap',
                weak_topic: 'Target',
                bookmarked: 'Bookmark',
                incorrect: 'XCircle',
              };
              const modeLabels: Record<string, string> = {
                learning: 'Learning Mode',
                exam: 'Exam Mode',
                quick_quiz: 'Quick Quiz',
                weak_topic: 'Weak Topic',
                bookmarked: 'Bookmarked',
                incorrect: 'Incorrect Answers',
              };
              return (
                <div key={ms.mode} className="flex items-center gap-3 p-3 rounded-xl bg-cockpit-900/50 border border-cockpit-800">
                  <div className="w-9 h-9 rounded-lg bg-cockpit-800 flex items-center justify-center">
                    <Icon name={modeIcons[ms.mode] || 'Activity'} size={18} className="text-cockpit-300" />
                  </div>
                  <div className="flex-1">
                    <div className="text-sm font-medium text-white">{modeLabels[ms.mode] || ms.mode}</div>
                    <div className="text-xs text-cockpit-500">{ms.count} sessions · {ms.total} questions</div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-bold text-white">{ms.avgScore}%</div>
                    <div className="text-xs text-cockpit-500">avg</div>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Recent sessions */}
      <Card className="mt-6">
        <h2 className="text-lg font-semibold text-white mb-4">Recent Sessions</h2>
        <div className="space-y-2">
          {sessions.slice(0, 10).map((s) => {
            const subject = subjects.find(sub => sub.id === s.subject_id);
            return (
              <div key={s.id} className="flex items-center gap-3 p-3 rounded-xl bg-cockpit-900/50 border border-cockpit-800">
                <div className={`w-2 h-10 rounded-full ${Number(s.score_percentage) >= 75 ? 'bg-accent-500' : Number(s.score_percentage) >= 50 ? 'bg-warning-500' : 'bg-danger-500'}`} />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-white">
                    {subject?.name || 'Mixed Subjects'}
                  </div>
                  <div className="text-xs text-cockpit-500 capitalize">
                    {s.mode.replace('_', ' ')} · {s.total_questions} questions · {formatTime(s.time_spent_seconds)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold text-white">{Math.round(Number(s.score_percentage))}%</div>
                  <div className="text-xs text-cockpit-500">{s.correct_answers}/{s.total_questions}</div>
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
