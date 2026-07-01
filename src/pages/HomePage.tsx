import { useEffect, useState } from 'react';
import { Link } from '../context/RouterContext';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { Icon, getSubjectIcon, type IconName } from '../components/Icons';
import type { Subject } from '../types';

export function HomePage() {
  const { profile } = useAuth();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [stats, setStats] = useState({ questions: 0, subjects: 0, students: 0 });

  useEffect(() => {
    (async () => {
      const { data: subData } = await supabase
        .from('subjects')
        .select('*')
        .eq('is_published', true)
        .order('sort_order');
      if (subData) setSubjects(subData as Subject[]);

      const { count } = await supabase
        .from('questions')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'published');

      setStats({
        questions: count ?? 0,
        subjects: subData?.length ?? 0,
        students: 1247,
      });
    })();
  }, []);

  return (
    <div className="min-h-screen bg-cockpit-950">
      {/* Hero */}
      <section className="relative overflow-hidden grid-pattern">
        <div className="absolute inset-0 radial-glow" />
        <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-sky-500/5 rounded-full blur-3xl" />
        <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-accent-500/5 rounded-full blur-3xl" />

        <div className="relative max-w-6xl mx-auto px-6 pt-20 pb-24 lg:pt-28 lg:pb-32">
          <div className="text-center max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-sky-500/10 border border-sky-500/20 text-sky-400 text-xs font-semibold mb-6 animate-fade-in">
              <Icon name="Sparkles" size={14} />
              <span>ATPL · PPL · CPL Theory Training</span>
            </div>
            <h1 className="text-4xl lg:text-6xl font-bold text-white tracking-tight leading-tight animate-slide-up">
              Train smarter. Pass aviation<br />exams with <span className="text-gradient">confidence.</span>
            </h1>
            <p className="mt-6 text-lg text-cockpit-400 max-w-2xl mx-auto animate-slide-up">
              A modern aviation training platform built for understanding, not memorization.
              Track your progress, identify weak areas, and study with guided explanations.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3 animate-slide-up">
              <Link to={profile ? '/dashboard' : '/signup'} className="btn-primary flex items-center gap-2 px-6 py-3 text-base">
                <Icon name="GraduationCap" size={20} />
                Start Learning
              </Link>
              <Link to="/study/quick_quiz" className="btn-secondary flex items-center gap-2 px-6 py-3 text-base">
                <Icon name="Zap" size={20} />
                Try Demo Quiz
              </Link>
            </div>
            <div className="mt-12 flex items-center justify-center gap-8 text-sm text-cockpit-500">
              <div className="flex items-center gap-2">
                <Icon name="CheckCircle2" size={16} className="text-accent-400" />
                <span>No credit card required</span>
              </div>
              <div className="flex items-center gap-2">
                <Icon name="CheckCircle2" size={16} className="text-accent-400" />
                <span>Free to start</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats bar */}
      <section className="border-y border-cockpit-800 bg-cockpit-900/30">
        <div className="max-w-6xl mx-auto px-6 py-8">
          <div className="grid grid-cols-3 gap-4 lg:gap-8">
            <Stat number={`${stats.questions}+`} label="Practice Questions" icon="BookOpen" />
            <Stat number={`${stats.subjects}`} label="ATPL Subjects" icon="Layers" />
            <Stat number={`${stats.students.toLocaleString()}+`} label="Active Students" icon="Users" />
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-20 lg:py-28">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="section-title text-3xl lg:text-4xl">Everything you need to pass</h2>
            <p className="mt-4 text-cockpit-400 max-w-2xl mx-auto">
              Comprehensive tools designed for serious aviation students who want to truly understand the material.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            <Feature icon="GraduationCap" title="Guided Study Modes" description="Learning mode with instant explanations, exam mode for simulation, quick quizzes, and weak-topic practice." />
            <Feature icon="BarChart3" title="Performance Analytics" description="Track your scores, time spent, and improvement trends across every subject and module." />
            <Feature icon="Lightbulb" title="Deep Explanations" description="Understand why answers are correct and why others are wrong, with memory aids and references." />
            <Feature icon="Calendar" title="Smart Study Planner" description="Set your exam date and available time — we generate a daily plan with topic sequencing." />
            <Feature icon="Layers" title="Flashcards with SRS" description="Create flashcards from questions and review them with spaced repetition for long-term retention." />
            <Feature icon="Target" title="Weak Area Analysis" description="Automatically identify your weakest topics and focus your study time where it matters most." />
          </div>
        </div>
      </section>

      {/* Popular subjects */}
      <section className="py-20 bg-cockpit-900/30 border-y border-cockpit-800">
        <div className="max-w-6xl mx-auto px-6">
          <div className="flex items-end justify-between mb-12">
            <div>
              <h2 className="section-title text-3xl">Popular Subjects</h2>
              <p className="mt-2 text-cockpit-400">Browse our comprehensive ATPL question bank by subject</p>
            </div>
            <Link to="/questions" className="hidden sm:flex items-center gap-2 text-sm text-sky-400 hover:text-sky-300 font-medium">
              View all <Icon name="ArrowRight" size={16} />
            </Link>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {subjects.slice(0, 6).map((subject) => (
              <Link key={subject.id} to={`/questions?subject=${subject.slug}`} className="group">
                <div className="card hover:border-cockpit-600 transition-all duration-300 group-hover:scale-[1.02]">
                  <div className="flex items-start gap-4">
                    <div
                      className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0"
                      style={{ backgroundColor: `${subject.color}15`, color: subject.color }}
                    >
                      <Icon name={getSubjectIcon(subject.icon)} size={24} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-white group-hover:text-sky-400 transition-colors">{subject.name}</h3>
                      <p className="mt-1 text-sm text-cockpit-400 line-clamp-2">{subject.description}</p>
                      <div className="mt-3 flex items-center gap-2">
                        <span className="badge-neutral">{subject.license_type}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Study workflow */}
      <section className="py-20 lg:py-28">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="section-title text-3xl lg:text-4xl">Your study workflow</h2>
            <p className="mt-4 text-cockpit-400 max-w-2xl mx-auto">
              A structured approach that takes you from first principles to exam-ready.
            </p>
          </div>

          <div className="grid md:grid-cols-4 gap-6">
            <WorkflowStep step="01" icon="BookOpen" title="Browse Questions" description="Explore the question bank by subject, module, difficulty, or tags." />
            <WorkflowStep step="02" icon="GraduationCap" title="Study & Learn" description="Use learning mode for instant explanations or exam mode for simulation." />
            <WorkflowStep step="03" icon="BarChart3" title="Track Progress" description="Monitor your performance, identify weak areas, and watch your scores improve." />
            <WorkflowStep step="04" icon="Trophy" title="Pass with Confidence" description="Walk into your exam knowing you've prepared the smart way." />
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-20 bg-cockpit-900/30 border-t border-cockpit-800">
        <div className="max-w-3xl mx-auto px-6">
          <div className="text-center mb-12">
            <h2 className="section-title text-3xl">Frequently Asked Questions</h2>
          </div>
          <div className="space-y-3">
            <FAQItem q="Is Exam.aero free to use?" a="Yes! You can browse questions, view limited explanations, and complete demo quizzes for free. Create a free account to save progress, track performance, and access study planning tools." />
            <FAQItem q="Which licenses are supported?" a="Currently we cover ATPL, PPL, and CPL theory. We're expanding to include cabin crew and maintenance training in the future." />
            <FAQItem q="How is this different from other question banks?" a="Exam.aero focuses on understanding, not memorization. Every question comes with a detailed explanation of why the correct answer is right and why the wrong answers are wrong, plus memory aids and references." />
            <FAQItem q="Can I track my progress over time?" a="Yes. Your dashboard shows overall progress, subject completion, performance graphs, daily streaks, weak areas, and recommended next actions." />
            <FAQItem q="Is there a study planner?" a="Yes. Set your exam date, select subjects, and choose your available daily study time. The planner generates a day-by-day schedule with topic sequencing and estimated completion." />
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 lg:py-28">
        <div className="max-w-4xl mx-auto px-6">
          <div className="relative glass rounded-3xl p-10 lg:p-16 text-center overflow-hidden">
            <div className="absolute inset-0 radial-glow" />
            <div className="relative">
              <h2 className="text-3xl lg:text-4xl font-bold text-white">Ready to start your journey?</h2>
              <p className="mt-4 text-cockpit-400 max-w-xl mx-auto">
                Join thousands of aviation students who are studying smarter, not harder.
              </p>
              <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
                <Link to={profile ? '/dashboard' : '/signup'} className="btn-primary px-6 py-3 text-base flex items-center gap-2">
                  <Icon name="GraduationCap" size={20} />
                  {profile ? 'Go to Dashboard' : 'Create Free Account'}
                </Link>
                <Link to="/questions" className="btn-secondary px-6 py-3 text-base">
                  Browse Questions
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-cockpit-800 py-12">
        <div className="max-w-6xl mx-auto px-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-sm text-cockpit-500">
              <Icon name="Plane" size={16} />
              <span>Exam.aero — Aviation training platform</span>
            </div>
            <div className="flex items-center gap-6 text-sm text-cockpit-500">
              <Link to="/questions" className="hover:text-cockpit-300 transition-colors">Questions</Link>
              <Link to="/study" className="hover:text-cockpit-300 transition-colors">Study</Link>
              <span>© 2026 Exam.aero</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

function Stat({ number, label, icon }: { number: string; label: string; icon: IconName }) {
  return (
    <div className="flex items-center gap-3 lg:gap-4">
      <div className="w-10 h-10 lg:w-12 lg:h-12 rounded-xl bg-sky-500/10 text-sky-400 flex items-center justify-center flex-shrink-0">
        <Icon name={icon} size={20} />
      </div>
      <div>
        <div className="text-xl lg:text-2xl font-bold text-white">{number}</div>
        <div className="text-xs lg:text-sm text-cockpit-400">{label}</div>
      </div>
    </div>
  );
}

function Feature({ icon, title, description }: { icon: IconName; title: string; description: string }) {
  return (
    <div className="card hover:border-cockpit-600 transition-all duration-300 group">
      <div className="w-12 h-12 rounded-xl bg-sky-500/10 text-sky-400 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300">
        <Icon name={icon} size={24} />
      </div>
      <h3 className="font-semibold text-white mb-2">{title}</h3>
      <p className="text-sm text-cockpit-400 leading-relaxed">{description}</p>
    </div>
  );
}

function WorkflowStep({ step, icon, title, description }: { step: string; icon: IconName; title: string; description: string }) {
  return (
    <div className="relative">
      <div className="text-xs font-mono text-sky-500/60 mb-3">{step}</div>
      <div className="w-12 h-12 rounded-xl bg-cockpit-800 text-sky-400 flex items-center justify-center mb-4 border border-cockpit-700">
        <Icon name={icon} size={24} />
      </div>
      <h3 className="font-semibold text-white mb-2">{title}</h3>
      <p className="text-sm text-cockpit-400 leading-relaxed">{description}</p>
    </div>
  );
}

function FAQItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="glass rounded-xl overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between p-5 text-left hover:bg-cockpit-800/30 transition-colors"
      >
        <span className="font-medium text-white pr-4">{q}</span>
        <Icon name={open ? 'ChevronUp' : 'ChevronDown'} size={20} className="text-cockpit-400 flex-shrink-0" />
      </button>
      {open && (
        <div className="px-5 pb-5 text-sm text-cockpit-400 leading-relaxed animate-fade-in">
          {a}
        </div>
      )}
    </div>
  );
}
