import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import type { Profile, UserRole, StudyTrack, Region } from '../types';

interface OnboardingData {
  study_track: StudyTrack;
  region: Region;
  training_stage: string;
  current_subjects: string[];
  exam_date: string | null;
  weekly_availability_hours: number;
  training_org: string | null;
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  role: UserRole;
  isGuest: boolean;
  isUser: boolean;
  isPremium: boolean;
  isStaff: boolean;
  isModerator: boolean;
  isAdmin: boolean;
  needsOnboarding: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string, displayName?: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  completeOnboarding: (data: OnboardingData) => Promise<{ error: string | null }>;
  changePassword: (newPassword: string) => Promise<{ error: string | null }>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) {
        loadProfile(session.user.id);
      } else {
        setLoading(false);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) {
        (async () => {
          await loadProfile(session.user.id);
          await supabase.from('profiles').update({ last_login: new Date().toISOString() }).eq('id', session.user.id);
        })();
      } else {
        setProfile(null);
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  async function loadProfile(userId: string) {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      console.error('Error loading profile:', error);
    } else {
      setProfile(data as Profile | null);
    }
    setLoading(false);
  }

  async function refreshProfile() {
    if (session?.user) {
      await loadProfile(session.user.id);
    }
  }

  async function signIn(email: string, password: string) {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error?.message ?? null };
  }

  async function signUp(email: string, password: string, displayName?: string) {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { display_name: displayName } },
    });
    if (error) return { error: error.message };
    if (data.user) {
      await supabase.from('profiles').upsert({
        id: data.user.id,
        email,
        display_name: displayName ?? email.split('@')[0],
        role: 'user',
      });
    }
    return { error: null };
  }

  async function completeOnboarding(data: OnboardingData) {
    if (!session?.user) return { error: 'Not authenticated' };
    const { error } = await supabase.from('profiles').update({
      study_track: data.study_track,
      region: data.region,
      training_stage: data.training_stage,
      current_subjects: data.current_subjects,
      exam_date: data.exam_date,
      weekly_availability_hours: data.weekly_availability_hours,
      training_org: data.training_org,
    }).eq('id', session.user.id);
    if (error) return { error: error.message };
    await refreshProfile();
    return { error: null };
  }

  async function changePassword(newPassword: string) {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) return { error: error.message };
    if (session?.user) {
      await supabase.from('profiles').update({ must_change_password: false }).eq('id', session.user.id);
      await refreshProfile();
    }
    return { error: null };
  }

  async function signOut() {
    await supabase.auth.signOut();
    setProfile(null);
  }

  const role: UserRole = profile?.role ?? 'guest';
  const isGuest = role === 'guest';
  const isUser = role === 'user' || role === 'premium' || role === 'moderator' || role === 'admin';
  const isPremium = role === 'premium';
  const isStaff = role === 'moderator' || role === 'admin';
  const isModerator = role === 'moderator';
  const isAdmin = role === 'admin';
  const needsOnboarding = !!profile && !profile.region;

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        profile,
        loading,
        role,
        isGuest,
        isUser,
        isPremium,
        isStaff,
        isModerator,
        isAdmin,
        needsOnboarding,
        signIn,
        signUp,
        signOut,
        refreshProfile,
        completeOnboarding,
        changePassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
