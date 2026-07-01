import { useState, type ReactNode } from 'react';
import { useAuth } from '../context/AuthContext';
import { Link, useRouter } from '../context/RouterContext';
import { Logo } from './ui';
import { Icon, type IconName } from './Icons';
import type { UserRole, StudyTrack } from '../types';

interface NavItem {
  label: string;
  to: string;
  icon: IconName;
  roles?: UserRole[];
}

const navItems: NavItem[] = [
  { label: 'Dashboard', to: '/dashboard', icon: 'LayoutDashboard', roles: ['user', 'premium', 'moderator', 'admin'] },
  { label: 'Question Bank', to: '/questions', icon: 'BookOpen' },
  { label: 'Study Modes', to: '/study', icon: 'GraduationCap', roles: ['user', 'premium', 'moderator', 'admin'] },
  { label: 'Performance', to: '/performance', icon: 'BarChart3', roles: ['user', 'premium', 'moderator', 'admin'] },
  { label: 'Study Planner', to: '/planner', icon: 'Calendar', roles: ['user', 'premium', 'moderator', 'admin'] },
  { label: 'Flashcards', to: '/flashcards', icon: 'Layers', roles: ['user', 'premium', 'moderator', 'admin'] },
];

const adminItems: NavItem[] = [
  { label: 'Admin Panel', to: '/admin', icon: 'Settings', roles: ['moderator', 'admin'] },
];

const trackLabels: Record<StudyTrack, string> = {
  PPL: 'PPL Student',
  CPL: 'CPL Student',
  ATPL: 'ATPL Student',
  CabinCrew: 'Cabin Crew',
};

const trackColors: Record<StudyTrack, string> = {
  PPL: 'text-sky-400',
  CPL: 'text-accent-400',
  ATPL: 'text-warning-400',
  CabinCrew: 'text-danger-400',
};

export function Layout({ children }: { children: ReactNode }) {
  const { path, navigate } = useRouter();
  const { profile, signOut } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const visibleItems = navItems.filter(item => !item.roles || (profile && item.roles.includes(profile.role)) || (!profile && item.roles?.includes('guest' as UserRole)));
  const visibleAdminItems = adminItems.filter(item => profile && item.roles?.includes(profile.role));

  function handleNav(to: string) {
    navigate(to);
    setSidebarOpen(false);
  }

  function isActive(to: string) {
    if (to === '/') return path === '/';
    return path === to || path.startsWith(to + '/');
  }

  return (
    <div className="min-h-screen bg-cockpit-950">
      {sidebarOpen && (
        <div className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      <aside className={`fixed top-0 left-0 z-40 h-screen w-60 bg-cockpit-900/80 border-r border-cockpit-800 flex flex-col transition-transform duration-300 lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-cockpit-800">
          <Logo size="sm" />
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-cockpit-400 hover:text-white">
            <Icon name="X" size={18} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-2 py-3 space-y-0.5">
          <Link to="/" className={`${isActive('/') ? 'nav-link-active' : 'nav-link'} mb-1`} onClick={() => setSidebarOpen(false)}>
            <Icon name="Home" size={16} />
            <span>Home</span>
          </Link>
          {visibleItems.map((item) => (
            <a
              key={item.to}
              href={`#${item.to}`}
              onClick={(e) => { e.preventDefault(); handleNav(item.to); }}
              className={isActive(item.to) ? 'nav-link-active' : 'nav-link'}
            >
              <Icon name={item.icon} size={16} />
              <span>{item.label}</span>
            </a>
          ))}
          {visibleAdminItems.length > 0 && (
            <>
              <div className="pt-4 pb-1.5 px-3 label">Administration</div>
              {visibleAdminItems.map((item) => (
                <a
                  key={item.to}
                  href={`#${item.to}`}
                  onClick={(e) => { e.preventDefault(); handleNav(item.to); }}
                  className={isActive(item.to) ? 'nav-link-active' : 'nav-link'}
                >
                  <Icon name={item.icon} size={16} />
                  <span>{item.label}</span>
                </a>
              ))}
            </>
          )}
        </nav>

        <div className="px-2 py-2 border-t border-cockpit-800">
          {profile ? (
            <div className="space-y-1">
              <Link to="/profile" className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-cockpit-800/60 transition-colors" onClick={() => setSidebarOpen(false)}>
                <div className="w-8 h-8 rounded-md bg-sky-500/20 text-sky-400 flex items-center justify-center text-sm font-semibold flex-shrink-0">
                  {(profile.display_name || profile.email)[0].toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-white truncate">{profile.display_name || profile.email}</div>
                  <div className="text-xs text-cockpit-500 flex items-center gap-1.5">
                    <span className="capitalize">{profile.role}</span>
                    {profile.study_track && (
                      <>
                        <span>·</span>
                        <span className={trackColors[profile.study_track]}>{trackLabels[profile.study_track]}</span>
                      </>
                    )}
                  </div>
                </div>
              </Link>
              <button
                onClick={() => { signOut(); navigate('/'); }}
                className="nav-link w-full"
              >
                <Icon name="LogOut" size={16} />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <div className="space-y-1.5">
              <Link to="/login" className="btn-primary w-full text-center block" onClick={() => setSidebarOpen(false)}>
                Sign In
              </Link>
              <Link to="/signup" className="btn-secondary w-full text-center block" onClick={() => setSidebarOpen(false)}>
                Create Account
              </Link>
            </div>
          )}
        </div>
      </aside>

      <div className="lg:ml-60">
        <header className="lg:hidden sticky top-0 z-20 bg-cockpit-900/80 border-b border-cockpit-800 px-4 py-3 flex items-center justify-between">
          <button onClick={() => setSidebarOpen(true)} className="text-cockpit-300 hover:text-white">
            <Icon name="Menu" size={22} />
          </button>
          <Logo size="sm" />
          <div className="w-5" />
        </header>

        <main className="min-h-screen">
          {children}
        </main>
      </div>
    </div>
  );
}
