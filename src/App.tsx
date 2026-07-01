import { AuthProvider, useAuth } from './context/AuthContext';
import { RouterProvider, useRouter } from './context/RouterContext';
import { Layout } from './components/Layout';
import { Spinner } from './components/ui';
import { HomePage } from './pages/HomePage';
import { AuthPage } from './pages/AuthPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { DashboardPage } from './pages/DashboardPage';
import { QuestionBankPage } from './pages/QuestionBankPage';
import { QuestionDetailPage } from './pages/QuestionDetailPage';
import { StudyModesPage } from './pages/StudyModesPage';
import { StudyPage } from './pages/StudyPage';
import { PerformancePage } from './pages/PerformancePage';
import { PlannerPage } from './pages/PlannerPage';
import { FlashcardsPage } from './pages/FlashcardsPage';
import { AdminPage } from './pages/AdminPage';
import { ProfilePage } from './pages/ProfilePage';
import type { StudyMode } from './types';

function AppRoutes() {
  const { path } = useRouter();
  const { loading, user, isStaff, needsOnboarding } = useAuth();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-cockpit-950">
        <Spinner size="lg" />
      </div>
    );
  }

  const cleanPath = path.split('?')[0];
  const segments = cleanPath.split('/').filter(Boolean);

  if (cleanPath === '/login') return <AuthPage mode="login" />;
  if (cleanPath === '/signup') return <AuthPage mode="signup" />;

  // Force onboarding for authenticated users who haven't completed it
  if (user && needsOnboarding && cleanPath !== '/onboarding' && cleanPath !== '/' && cleanPath !== '/questions') {
    return <OnboardingPage />;
  }

  if (cleanPath === '/onboarding' && user) return <OnboardingPage />;

  const protectedRoutes = ['/dashboard', '/performance', '/planner', '/flashcards', '/profile'];
  if (protectedRoutes.includes(cleanPath) && !user) {
    return <AuthPage mode="login" />;
  }

  if (cleanPath === '/admin' && !isStaff) {
    return (
      <Layout>
        <div className="max-w-4xl mx-auto px-4 py-8">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-white mb-2">Access Denied</h1>
            <p className="text-cockpit-400">You need staff privileges to access this page.</p>
          </div>
        </div>
      </Layout>
    );
  }

  let content: React.ReactNode;

  if (cleanPath === '/' || cleanPath === '') {
    content = <HomePage />;
  } else if (cleanPath === '/dashboard') {
    content = <DashboardPage />;
  } else if (cleanPath === '/questions') {
    content = <QuestionBankPage />;
  } else if (segments[0] === 'questions' && segments[1]) {
    content = <QuestionDetailPage questionId={segments[1]} />;
  } else if (cleanPath === '/study') {
    content = <StudyModesPage />;
  } else if (segments[0] === 'study' && segments[1]) {
    const mode = segments[1] as StudyMode;
    if (['learning', 'exam', 'quick_quiz', 'weak_topic', 'bookmarked', 'incorrect'].includes(mode)) {
      content = <StudyPage mode={mode} />;
    } else {
      content = <StudyModesPage />;
    }
  } else if (cleanPath === '/performance') {
    content = <PerformancePage />;
  } else if (cleanPath === '/planner') {
    content = <PlannerPage />;
  } else if (cleanPath === '/flashcards') {
    content = <FlashcardsPage />;
  } else if (cleanPath === '/admin') {
    content = <AdminPage />;
  } else if (cleanPath === '/profile') {
    content = <ProfilePage />;
  } else {
    content = (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center">
        <h1 className="text-4xl font-bold text-white mb-4">404</h1>
        <p className="text-cockpit-400 mb-8">Page not found</p>
        <a href="#/" className="btn-primary inline-block">Back to Home</a>
      </div>
    );
  }

  return <Layout>{content}</Layout>;
}

export default function App() {
  return (
    <RouterProvider>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </RouterProvider>
  );
}
