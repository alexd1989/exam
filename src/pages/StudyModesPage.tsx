import { Link } from '../context/RouterContext';
import { Card, Badge } from '../components/ui';
import { Icon, type IconName } from '../components/Icons';
import { useAuth } from '../context/AuthContext';
import type { StudyMode } from '../types';

export function StudyModesPage() {
  const { user } = useAuth();

  const modes: { mode: StudyMode; title: string; description: string; icon: IconName; color: string; requiresAuth: boolean; locked?: boolean }[] = [
    { mode: 'learning', title: 'Learning Mode', description: 'Study with instant explanations after each question. See why answers are correct and wrong.', icon: 'GraduationCap', color: 'text-sky-400', requiresAuth: false },
    { mode: 'exam', title: 'Exam Mode', description: 'Timed exam simulation. No explanations until the end. Get a full results summary.', icon: 'ClipboardList', color: 'text-warning-400', requiresAuth: false },
    { mode: 'quick_quiz', title: 'Quick Quiz', description: '10 random questions across all subjects. Perfect for a quick knowledge check.', icon: 'Zap', color: 'text-warning-400', requiresAuth: false },
    { mode: 'weak_topic', title: 'Weak Topic Practice', description: 'Automatically generates questions from your weakest subject areas.', icon: 'Target', color: 'text-danger-400', requiresAuth: true },
    { mode: 'bookmarked', title: 'Bookmarked Questions', description: 'Review questions you have saved while studying.', icon: 'Bookmark', color: 'text-sky-400', requiresAuth: true },
    { mode: 'incorrect', title: 'Incorrect Answers', description: 'Review questions you previously got wrong to reinforce learning.', icon: 'XCircle', color: 'text-danger-400', requiresAuth: true },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 lg:px-6 py-6 lg:py-8">
      <div className="mb-8">
        <h1 className="text-2xl lg:text-3xl font-bold text-white">Study Modes</h1>
        <p className="mt-1 text-cockpit-400">Choose how you want to study today</p>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {modes.map((m) => {
          const needsAuth = m.requiresAuth && !user;
          return (
            <Link
              key={m.mode}
              to={needsAuth ? '/login' : `/study/${m.mode}`}
              className="block"
            >
              <Card className="hover:border-cockpit-600 transition-all duration-200 group h-full">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-xl bg-cockpit-800 flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform duration-300">
                    <Icon name={m.icon} size={24} className={m.color} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-semibold text-white group-hover:text-sky-400 transition-colors">{m.title}</h3>
                      {needsAuth && <Badge variant="warning">Sign in</Badge>}
                    </div>
                    <p className="text-sm text-cockpit-400 leading-relaxed">{m.description}</p>
                  </div>
                </div>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Premium locked features */}
      <div className="mt-8">
        <div className="flex items-center gap-2 mb-4">
          <Icon name="Lock" size={18} className="text-warning-400" />
          <h2 className="text-lg font-semibold text-white">Premium Study Features</h2>
          <Badge variant="warning">Coming Soon</Badge>
        </div>
        <div className="grid md:grid-cols-2 gap-4">
          <Card className="opacity-60">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl bg-cockpit-800 flex items-center justify-center flex-shrink-0">
                <Icon name="Sparkles" size={24} className="text-cockpit-500" />
              </div>
              <div>
                <h3 className="font-semibold text-cockpit-300 mb-1">AI Explanations</h3>
                <p className="text-sm text-cockpit-500">Get AI-powered deeper explanations for any question.</p>
              </div>
            </div>
          </Card>
          <Card className="opacity-60">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl bg-cockpit-800 flex items-center justify-center flex-shrink-0">
                <Icon name="Brain" size={24} className="text-cockpit-500" />
              </div>
              <div>
                <h3 className="font-semibold text-cockpit-300 mb-1">Smart Study Recommendations</h3>
                <p className="text-sm text-cockpit-500">AI-driven recommendations for what to study next based on your performance.</p>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
