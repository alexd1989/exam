import type { ReactNode } from 'react';
import { Link } from '../../context/RouterContext';

export function Logo({ size = 'md', showText = true }: { size?: 'sm' | 'md' | 'lg'; showText?: boolean }) {
  const sizes = {
    sm: { box: 'w-7 h-7', text: 'text-base' },
    md: { box: 'w-9 h-9', text: 'text-lg' },
    lg: { box: 'w-12 h-12', text: 'text-2xl' },
  };
  const s = sizes[size];

  return (
    <Link to="/" className="flex items-center gap-2.5 group">
      <div className={`${s.box} rounded-xl bg-cockpit-900 border border-sky-500/30 flex items-center justify-center shadow-lg shadow-sky-500/10 group-hover:shadow-sky-500/30 group-hover:border-sky-500/50 transition-all duration-300`}>
        <svg viewBox="0 0 32 32" fill="none" className="w-3/4 h-3/4">
          <path d="M16 3L9 26l7-3.5L23 26 16 3z" fill="url(#logo-grad)" stroke="#5faeff" strokeWidth="0.8" strokeLinejoin="round"/>
          <path d="M16 3L9 26l7-3.5L23 26 16 3z" fill="#5faeff" opacity="0.15"/>
          <circle cx="16" cy="14" r="1.5" fill="#fff"/>
          <defs>
            <linearGradient id="logo-grad" x1="16" y1="3" x2="16" y2="26" gradientUnits="userSpaceOnUse">
              <stop stopColor="#3b8eff"/>
              <stop offset="1" stopColor="#1a59e0"/>
            </linearGradient>
          </defs>
        </svg>
      </div>
      {showText && (
        <span className={`${s.text} font-bold text-white tracking-tight`}>
          Exam<span className="text-sky-400">.aero</span>
        </span>
      )}
    </Link>
  );
}

export function Card({ children, className = '', onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  return (
    <div className={`card ${className} ${onClick ? 'cursor-pointer hover:border-cockpit-700 transition-all duration-200' : ''}`} onClick={onClick}>
      {children}
    </div>
  );
}

export function Badge({ children, variant = 'neutral' }: { children: ReactNode; variant?: 'sky' | 'accent' | 'warning' | 'danger' | 'neutral' }) {
  const variants = {
    sky: 'badge-sky',
    accent: 'badge-accent',
    warning: 'badge-warning',
    danger: 'badge-danger',
    neutral: 'badge-neutral',
  };
  return <span className={variants[variant]}>{children}</span>;
}

export function ProgressBar({ value, max = 100, color = 'sky', size = 'md' }: { value: number; max?: number; color?: string; size?: 'sm' | 'md' | 'lg' }) {
  const pct = Math.min(100, Math.max(0, (value / max) * 100));
  const heights = { sm: 'h-1.5', md: 'h-2.5', lg: 'h-3.5' };
  const colors: Record<string, string> = {
    sky: 'bg-sky-500',
    accent: 'bg-accent-500',
    warning: 'bg-warning-500',
    danger: 'bg-danger-500',
  };
  return (
    <div className={`w-full ${heights[size]} bg-cockpit-800 rounded-full overflow-hidden`}>
      <div
        className={`h-full ${colors[color] || colors.sky} rounded-full transition-all duration-500 ease-out`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function Spinner({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const sizes = { sm: 'w-4 h-4', md: 'w-8 h-8', lg: 'w-12 h-12' };
  return (
    <div className="flex items-center justify-center">
      <div className={`${sizes[size]} border-2 border-cockpit-700 border-t-sky-500 rounded-full animate-spin`} />
    </div>
  );
}

export function EmptyState({ icon, title, description, action }: { icon?: ReactNode; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      {icon && <div className="mb-4 text-cockpit-600">{icon}</div>}
      <h3 className="text-lg font-semibold text-cockpit-200 mb-2">{title}</h3>
      {description && <p className="text-sm text-cockpit-400 max-w-md mb-6">{description}</p>}
      {action}
    </div>
  );
}

export function Modal({ open, onClose, children, title, size = 'md' }: { open: boolean; onClose: () => void; children: ReactNode; title?: string; size?: 'sm' | 'md' | 'lg' | 'xl' }) {
  if (!open) return null;
  const sizes = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className={`relative w-full ${sizes[size]} glass rounded-2xl shadow-2xl max-h-[90vh] overflow-y-auto`}>
        {title && (
          <div className="flex items-center justify-between p-5 border-b border-cockpit-800">
            <h2 className="text-lg font-bold text-white">{title}</h2>
            <button onClick={onClose} className="text-cockpit-400 hover:text-white transition-colors">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        )}
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function StatCard({ label, value, icon, trend, color = 'sky' }: { label: string; value: string | number; icon?: ReactNode; trend?: { value: number; label: string }; color?: string }) {
  const colors: Record<string, string> = {
    sky: 'text-sky-400 bg-sky-500/10',
    accent: 'text-accent-400 bg-accent-500/10',
    warning: 'text-warning-400 bg-warning-500/10',
    danger: 'text-danger-400 bg-danger-500/10',
  };
  return (
    <div className="card">
      <div className="flex items-start justify-between mb-3">
        <span className="text-sm text-cockpit-400 font-medium">{label}</span>
        {icon && <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${colors[color]}`}>{icon}</div>}
      </div>
      <div className="text-2xl font-bold text-white mb-1">{value}</div>
      {trend && (
        <div className="flex items-center gap-1.5 text-xs">
          <span className={trend.value >= 0 ? 'text-accent-400' : 'text-danger-400'}>
            {trend.value >= 0 ? '+' : ''}{trend.value}%
          </span>
          <span className="text-cockpit-500">{trend.label}</span>
        </div>
      )}
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <label className="flex items-center gap-3 cursor-pointer">
      <button
        type="button"
        onClick={() => onChange(!checked)}
        className={`relative w-11 h-6 rounded-full transition-colors duration-200 ${checked ? 'bg-sky-500' : 'bg-cockpit-700'}`}
      >
        <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full transition-transform duration-200 ${checked ? 'translate-x-5' : ''}`} />
      </button>
      {label && <span className="text-sm text-cockpit-300">{label}</span>}
    </label>
  );
}
