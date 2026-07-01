import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Link, useRouter } from '../context/RouterContext';
import { Logo, Spinner } from '../components/ui';
import { Icon } from '../components/Icons';

export function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const { signIn, signUp } = useAuth();
  const { navigate } = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    if (mode === 'login') {
      const { error } = await signIn(email, password);
      if (error) {
        setError(error);
        setLoading(false);
      } else {
        navigate('/dashboard');
      }
    } else {
      if (password.length < 6) {
        setError('Password must be at least 6 characters');
        setLoading(false);
        return;
      }
      const { error } = await signUp(email, password, displayName);
      if (error) {
        setError(error);
        setLoading(false);
      } else {
        navigate('/dashboard');
      }
    }
  }

  return (
    <div className="min-h-screen bg-cockpit-950 flex items-center justify-center p-4 grid-pattern">
      <div className="absolute inset-0 radial-glow" />
      <div className="relative w-full max-w-md">
        <div className="glass rounded-2xl p-8 shadow-2xl">
          <div className="flex flex-col items-center mb-8">
            <Logo size="lg" showText={false} />
            <h1 className="mt-4 text-2xl font-bold text-white">
              {mode === 'login' ? 'Welcome back' : 'Create your account'}
            </h1>
            <p className="mt-2 text-sm text-cockpit-400 text-center">
              {mode === 'login'
                ? 'Sign in to continue your aviation training'
                : 'Start your journey to passing aviation exams'}
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-danger-500/10 border border-danger-500/20 flex items-start gap-2.5">
              <Icon name="AlertCircle" size={18} className="text-danger-400 mt-0.5 flex-shrink-0" />
              <span className="text-sm text-danger-300">{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="block text-sm font-medium text-cockpit-300 mb-1.5">Display Name</label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="John Pilot"
                  className="input-field"
                />
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-cockpit-300 mb-1.5">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-cockpit-300 mb-1.5">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="input-field"
              />
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full flex items-center justify-center gap-2">
              {loading ? <Spinner size="sm" /> : <>
                {mode === 'login' ? 'Sign In' : 'Create Account'}
                <Icon name="ArrowRight" size={18} />
              </>}
            </button>
          </form>

          <div className="mt-6 text-center text-sm text-cockpit-400">
            {mode === 'login' ? (
              <>Don't have an account? <Link to="/signup" className="text-sky-400 hover:text-sky-300 font-medium">Sign up</Link></>
            ) : (
              <>Already have an account? <Link to="/login" className="text-sky-400 hover:text-sky-300 font-medium">Sign in</Link></>
            )}
          </div>
        </div>

        <div className="mt-6 text-center">
          <Link to="/" className="text-sm text-cockpit-500 hover:text-cockpit-300 transition-colors">
            Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}
