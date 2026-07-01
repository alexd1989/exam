import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { Card, Spinner, EmptyState, Badge } from '../components/ui';
import { Icon, getSubjectIcon } from '../components/Icons';
import type { Subject, StudyPlan, StudyPlanDay } from '../types';

export function PlannerPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [existingPlan, setExistingPlan] = useState<StudyPlan | null>(null);
  const [examDate, setExamDate] = useState('');
  const [dailyMinutes, setDailyMinutes] = useState(30);
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<Set<string>>(new Set());
  const [generating, setGenerating] = useState(false);
  const [generatedPlan, setGeneratedPlan] = useState<StudyPlanDay[]>([]);

  useEffect(() => {
    if (!user) { setLoading(false); return; }
    (async () => {
      const [subRes, planRes] = await Promise.all([
        supabase.from('subjects').select('*').eq('is_published', true).order('sort_order'),
        supabase.from('study_plans').select('*').eq('user_id', user.id).eq('is_active', true).maybeSingle(),
      ]);
      if (subRes.data) setSubjects(subRes.data as Subject[]);
      if (planRes.data) {
        const plan = planRes.data as StudyPlan;
        setExistingPlan(plan);
        setGeneratedPlan(plan.plan_data);
        setExamDate(plan.exam_date);
        setDailyMinutes(plan.daily_minutes);
        setSelectedSubjectIds(new Set(plan.subject_ids));
      }
      setLoading(false);
    })();
  }, [user]);

  function toggleSubject(id: string) {
    setSelectedSubjectIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function generatePlan() {
    if (!user || !examDate || selectedSubjectIds.size === 0) return;
    setGenerating(true);

    const selectedSubjects = subjects.filter(s => selectedSubjectIds.has(s.id));
    const exam = new Date(examDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const daysUntilExam = Math.max(1, Math.ceil((exam.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)));

    // Get modules for selected subjects
    const { data: modules } = await supabase
      .from('modules')
      .select('*, subject:subjects(*)')
      .in('subject_id', [...selectedSubjectIds])
      .eq('is_published', true)
      .order('sort_order');

    // Distribute modules across available days
    const totalMinutes = daysUntilExam * dailyMinutes;
    const totalModules = modules?.length || selectedSubjects.length;
    const minutesPerModule = Math.floor(totalMinutes / Math.max(1, totalModules));
    const questionsPerModule = Math.max(5, Math.floor(minutesPerModule / 2)); // ~2 min per question

    const plan: StudyPlanDay[] = [];
    let moduleIndex = 0;
    const allModules = modules || [];

    for (let day = 0; day < daysUntilExam; day++) {
      const date = new Date(today);
      date.setDate(date.getDate() + day);
      const dateStr = date.toISOString().split('T')[0];

      // Assign 1-2 modules per day
      const modulesForDay = Math.max(1, Math.ceil(allModules.length / daysUntilExam));
      for (let m = 0; m < modulesForDay && moduleIndex < allModules.length; m++) {
        const mod = allModules[moduleIndex];
        if (mod) {
          plan.push({
            date: dateStr,
            subject_id: mod.subject_id,
            subject_name: (mod as any).subject?.name || '',
            module_name: mod.name,
            minutes: dailyMinutes,
            questions: questionsPerModule,
            completed: false,
          });
          moduleIndex++;
        }
      }

      if (moduleIndex >= allModules.length && day < daysUntilExam - 1) {
        // Review days
        plan.push({
          date: dateStr,
          subject_id: selectedSubjects[day % selectedSubjects.length]?.id || '',
          subject_name: selectedSubjects[day % selectedSubjects.length]?.name || '',
          module_name: 'Review & Practice',
          minutes: dailyMinutes,
          questions: 20,
          completed: false,
        });
      }
    }

    setGeneratedPlan(plan);

    // Save to database
    const planData = {
      user_id: user.id,
      exam_date: examDate,
      subject_ids: [...selectedSubjectIds],
      daily_minutes: dailyMinutes,
      plan_data: plan,
      is_active: true,
    };

    if (existingPlan) {
      await supabase.from('study_plans').update(planData).eq('id', existingPlan.id);
    } else {
      const { data } = await supabase.from('study_plans').insert(planData).select('*').single();
      if (data) setExistingPlan(data as StudyPlan);
    }

    setGenerating(false);
  }

  if (loading) {
    return <div className="flex items-center justify-center min-h-[60vh]"><Spinner size="lg" /></div>;
  }

  if (!user) {
    return <div className="max-w-4xl mx-auto px-4 py-8"><EmptyState icon={<Icon name="Calendar" size={40} />} title="Sign in to use the Study Planner" description="Create a personalized study plan based on your exam date and available time." /></div>;
  }

  return (
    <div className="max-w-5xl mx-auto px-4 lg:px-6 py-6 lg:py-8">
      <div className="mb-8">
        <h1 className="text-2xl lg:text-3xl font-bold text-white">Study Planner</h1>
        <p className="mt-1 text-cockpit-400">Generate a personalized study plan for your exam</p>
      </div>

      {/* Configuration */}
      <Card className="mb-6">
        <h2 className="text-lg font-semibold text-white mb-4">Plan Settings</h2>
        <div className="grid sm:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-sm font-medium text-cockpit-300 mb-1.5">Exam Date</label>
            <input
              type="date"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              min={new Date().toISOString().split('T')[0]}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-cockpit-300 mb-1.5">Daily Study Time (minutes)</label>
            <input
              type="number"
              value={dailyMinutes}
              onChange={(e) => setDailyMinutes(Math.max(10, parseInt(e.target.value) || 30))}
              min={10}
              max={480}
              className="input-field"
            />
          </div>
        </div>

        <div className="mb-4">
          <label className="block text-sm font-medium text-cockpit-300 mb-2">Select Subjects</label>
          <div className="flex flex-wrap gap-2">
            {subjects.map((s) => (
              <button
                key={s.id}
                onClick={() => toggleSubject(s.id)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all flex items-center gap-1.5 ${
                  selectedSubjectIds.has(s.id)
                    ? 'bg-sky-500 text-white'
                    : 'bg-cockpit-800 text-cockpit-300 hover:bg-cockpit-700'
                }`}
              >
                <Icon name={getSubjectIcon(s.icon)} size={14} />
                {s.name}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={generatePlan}
          disabled={!examDate || selectedSubjectIds.size === 0 || generating}
          className="btn-primary flex items-center gap-2"
        >
          {generating ? <Spinner size="sm" /> : <Icon name="Sparkles" size={18} />}
          {existingPlan ? 'Regenerate Plan' : 'Generate Study Plan'}
        </button>
      </Card>

      {/* Generated plan */}
      {generatedPlan.length > 0 && (
        <Card>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-semibold text-white">Your Study Plan</h2>
              <p className="text-sm text-cockpit-400">
                {generatedPlan.length} study sessions · {generatedPlan.reduce((sum, d) => sum + d.minutes, 0)} minutes total
              </p>
            </div>
            {examDate && (
              <Badge variant="sky">
                <Icon name="Calendar" size={12} />
                Exam in {Math.max(0, Math.ceil((new Date(examDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))} days
              </Badge>
            )}
          </div>

          <div className="space-y-2 max-h-[500px] overflow-y-auto">
            {generatedPlan.map((day, i) => (
              <div
                key={i}
                className={`flex items-center gap-3 p-3 rounded-xl border transition-colors ${
                  day.completed
                    ? 'bg-accent-500/5 border-accent-500/20'
                    : 'bg-cockpit-900/50 border-cockpit-800'
                }`}
              >
                <div className="flex flex-col items-center justify-center w-12 h-12 rounded-lg bg-cockpit-800 flex-shrink-0">
                  <span className="text-xs text-cockpit-500">{new Date(day.date).toLocaleDateString('en', { month: 'short' })}</span>
                  <span className="text-lg font-bold text-white">{new Date(day.date).getDate()}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-white">{day.subject_name}</div>
                  <div className="text-xs text-cockpit-400">{day.module_name}</div>
                </div>
                <div className="flex items-center gap-3 text-xs text-cockpit-500">
                  <span className="flex items-center gap-1"><Icon name="Clock" size={12} />{day.minutes}m</span>
                  <span className="flex items-center gap-1"><Icon name="BookOpen" size={12} />{day.questions} Qs</span>
                </div>
                {day.completed && <Icon name="CheckCircle2" size={18} className="text-accent-400" />}
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
