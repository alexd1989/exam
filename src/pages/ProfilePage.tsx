import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { Badge, Spinner } from '../components/ui';
import { Icon } from '../components/Icons';
import type { UserRole, StudyTrack, Region } from '../types';

const STUDY_TRACKS: { id: StudyTrack; label: string }[] = [
  { id: 'PPL', label: 'PPL' },
  { id: 'CPL', label: 'CPL' },
  { id: 'ATPL', label: 'ATPL' },
  { id: 'CabinCrew', label: 'Cabin Crew' },
];

const REGIONS: { id: Region; label: string }[] = [
  { id: 'EASA', label: 'EASA' },
  { id: 'FAA', label: 'FAA' },
  { id: 'UK_CAA', label: 'UK CAA' },
  { id: 'Other', label: 'Other' },
];

function regionLabel(region: Region | null): string {
  if (!region) return '—';
  return REGIONS.find((r) => r.id === region)?.label ?? region;
}

function trackLabel(track: StudyTrack | null): string {
  if (!track) return '—';
  return STUDY_TRACKS.find((t) => t.id === track)?.label ?? track;
}

export function ProfilePage() {
  const { profile, user, refreshProfile, signOut, changePassword } = useAuth();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  // Profile information
  const [displayName, setDisplayName] = useState(profile?.display_name || '');
  const [bio, setBio] = useState(profile?.bio || '');

  // Training details
  const [studyTrack, setStudyTrack] = useState<StudyTrack>(profile?.study_track ?? 'PPL');
  const [region, setRegion] = useState<Region | null>(profile?.region ?? null);
  const [trainingStage, setTrainingStage] = useState(profile?.training_stage || '');
  const [targetLicense, setTargetLicense] = useState(profile?.target_license || 'ATPL');
  const [examDate, setExamDate] = useState(profile?.exam_date || '');
  const [weeklyAvailability, setWeeklyAvailability] = useState(profile?.weekly_availability_hours ?? 5);
  const [trainingOrg, setTrainingOrg] = useState(profile?.training_org || '');
  const [dailyGoal, setDailyGoal] = useState(profile?.daily_goal_minutes || 30);

  // Security
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState(false);

  async function saveProfile() {
    if (!user) return;
    setSaving(true);
    await supabase.from('profiles').update({
      display_name: displayName,
      bio,
      study_track: studyTrack,
      region,
      training_stage: trainingStage || null,
      target_license: targetLicense,
      exam_date: examDate || null,
      weekly_availability_hours: weeklyAvailability,
      training_org: trainingOrg || null,
      daily_goal_minutes: dailyGoal,
    }).eq('id', user.id);
    await refreshProfile();
    setSaving(false);
    setEditing(false);
  }

  async function submitPasswordChange() {
    setPasswordError(null);
    setPasswordSuccess(false);
    if (newPassword.length < 8) {
      setPasswordError('Password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match.');
      return;
    }
    setPasswordSaving(true);
    const { error } = await changePassword(newPassword);
    setPasswordSaving(false);
    if (error) {
      setPasswordError(error);
      return;
    }
    setPasswordSuccess(true);
    setNewPassword('');
    setConfirmPassword('');
  }

  if (!profile) {
    return <div className="flex items-center justify-center min-h-[60vh]"><Spinner size="lg" /></div>;
  }

  const roleColors: Record<UserRole, 'sky' | 'accent' | 'warning' | 'danger' | 'neutral'> = {
    guest: 'neutral',
    user: 'sky',
    premium: 'warning',
    moderator: 'accent',
    admin: 'danger',
  };

  return (
    <div className="max-w-3xl mx-auto px-4 lg:px-6 py-6 lg:py-8">
      <div className="mb-8">
        <h1 className="heading-1">Profile</h1>
        <p className="mt-1 text-cockpit-400">Manage your account and study preferences</p>
      </div>

      {/* Profile header */}
      <div className="panel mb-6">
        <div className="panel-body">
          <div className="flex items-start gap-4">
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-sky-500 to-sky-700 flex items-center justify-center text-white font-bold text-2xl flex-shrink-0">
              {(profile.display_name || profile.email)[0].toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <h2 className="text-xl font-bold text-white">{profile.display_name || profile.email.split('@')[0]}</h2>
                <Badge variant={roleColors[profile.role]}>{profile.role}</Badge>
                {profile.study_track && <Badge variant="sky">{trackLabel(profile.study_track)}</Badge>}
                {profile.region && <Badge variant="accent">{regionLabel(profile.region)}</Badge>}
                {profile.must_change_password && (
                  <Badge variant="warning">
                    <span className="flex items-center gap-1">
                      <Icon name="AlertTriangle" size={12} />
                      Password change required
                    </span>
                  </Badge>
                )}
              </div>
              <p className="text-sm text-cockpit-400">{profile.email}</p>
              {profile.bio && <p className="text-sm text-cockpit-300 mt-2">{profile.bio}</p>}
            </div>
            {!editing && (
              <button onClick={() => setEditing(true)} className="btn-secondary flex items-center gap-2">
                <Icon name="Edit" size={16} />
                Edit
              </button>
            )}
          </div>
        </div>
      </div>

      {editing ? (
        <div className="space-y-6">
          {/* Profile Information */}
          <div className="panel">
            <div className="panel-header">
              <h2 className="heading-2">Profile Information</h2>
            </div>
            <div className="panel-body space-y-4">
              <div>
                <label className="label">Display Name</label>
                <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="input-field mt-2" />
              </div>
              <div>
                <label className="label">Bio</label>
                <textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={3} className="input-field mt-2 resize-none" placeholder="Tell us about yourself..." />
              </div>
            </div>
          </div>

          {/* Training Details */}
          <div className="panel">
            <div className="panel-header">
              <h2 className="heading-2">Training Details</h2>
            </div>
            <div className="panel-body space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">Study Track</label>
                  <select value={studyTrack} onChange={(e) => setStudyTrack(e.target.value as StudyTrack)} className="input-field mt-2">
                    {STUDY_TRACKS.map((t) => (
                      <option key={t.id} value={t.id}>{t.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Region</label>
                  <select
                    value={region ?? ''}
                    onChange={(e) => setRegion((e.target.value || null) as Region | null)}
                    className="input-field mt-2"
                  >
                    <option value="">Select region…</option>
                    {REGIONS.map((r) => (
                      <option key={r.id} value={r.id}>{r.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">Training Stage</label>
                  <input
                    type="text"
                    value={trainingStage}
                    onChange={(e) => setTrainingStage(e.target.value)}
                    placeholder="e.g., Ground school, Self-study"
                    className="input-field mt-2"
                  />
                </div>
                <div>
                  <label className="label">Target License</label>
                  <select value={targetLicense} onChange={(e) => setTargetLicense(e.target.value)} className="input-field mt-2">
                    <option value="ATPL">ATPL</option>
                    <option value="PPL">PPL</option>
                    <option value="CPL">CPL</option>
                    <option value="Cabin">Cabin</option>
                  </select>
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">Exam Date</label>
                  <input type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)} className="input-field mt-2" />
                </div>
                <div>
                  <label className="label">Weekly Availability (hours/week)</label>
                  <input
                    type="number"
                    value={weeklyAvailability}
                    onChange={(e) => setWeeklyAvailability(Math.max(1, parseInt(e.target.value) || 1))}
                    min={1}
                    max={80}
                    className="input-field mt-2"
                  />
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">Training Organization <span className="normal-case text-cockpit-600">(optional)</span></label>
                  <input
                    type="text"
                    value={trainingOrg}
                    onChange={(e) => setTrainingOrg(e.target.value)}
                    placeholder="e.g., Oxford Aviation Academy"
                    className="input-field mt-2"
                  />
                </div>
                <div>
                  <label className="label">Daily Study Goal (minutes)</label>
                  <input
                    type="number"
                    value={dailyGoal}
                    onChange={(e) => setDailyGoal(parseInt(e.target.value) || 30)}
                    min={10}
                    max={480}
                    className="input-field mt-2"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Save / Cancel */}
          <div className="flex justify-end gap-2">
            <button onClick={() => setEditing(false)} className="btn-secondary">Cancel</button>
            <button onClick={saveProfile} disabled={saving} className="btn-primary flex items-center gap-2">
              {saving ? <Spinner size="sm" /> : <Icon name="Save" size={18} />}
              Save Changes
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Profile Information */}
          <div className="panel">
            <div className="panel-header">
              <h2 className="heading-2">Profile Information</h2>
            </div>
            <div className="panel-body">
              <div className="data-row">
                <Icon name="User" size={18} className="text-sky-400" />
                <span className="label flex-1">Display Name</span>
                <span className="text-sm font-medium text-white">{profile.display_name || '—'}</span>
              </div>
              {profile.bio && (
                <div className="data-row">
                  <Icon name="FileText" size={18} className="text-sky-400" />
                  <span className="label flex-1">Bio</span>
                  <span className="text-sm font-medium text-white text-right max-w-xs truncate">{profile.bio}</span>
                </div>
              )}
            </div>
          </div>

          {/* Training Details */}
          <div className="panel">
            <div className="panel-header">
              <h2 className="heading-2">Training Details</h2>
            </div>
            <div className="panel-body">
              <div className="data-row">
                <Icon name="GraduationCap" size={18} className="text-sky-400" />
                <span className="label flex-1">Study Track</span>
                <span className="text-sm font-medium text-white">{trackLabel(profile.study_track)}</span>
              </div>
              <div className="data-row">
                <Icon name="Map" size={18} className="text-sky-400" />
                <span className="label flex-1">Region</span>
                <span className="text-sm font-medium text-white">{regionLabel(profile.region)}</span>
              </div>
              <div className="data-row">
                <Icon name="Target" size={18} className="text-sky-400" />
                <span className="label flex-1">Training Stage</span>
                <span className="text-sm font-medium text-white">{profile.training_stage || '—'}</span>
              </div>
              <div className="data-row">
                <Icon name="Award" size={18} className="text-sky-400" />
                <span className="label flex-1">Target License</span>
                <span className="text-sm font-medium text-white">{profile.target_license}</span>
              </div>
              {profile.exam_date && (
                <div className="data-row">
                  <Icon name="Calendar" size={18} className="text-warning-400" />
                  <span className="label flex-1">Exam Date</span>
                  <span className="text-sm font-medium text-white">{new Date(profile.exam_date).toLocaleDateString()}</span>
                </div>
              )}
              <div className="data-row">
                <Icon name="Clock" size={18} className="text-accent-400" />
                <span className="label flex-1">Weekly Availability</span>
                <span className="text-sm font-medium text-white">{profile.weekly_availability_hours} hours/week</span>
              </div>
              <div className="data-row">
                <Icon name="Building2" size={18} className="text-sky-400" />
                <span className="label flex-1">Training Organization</span>
                <span className="text-sm font-medium text-white">{profile.training_org || '—'}</span>
              </div>
              <div className="data-row">
                <Icon name="Clock3" size={18} className="text-accent-400" />
                <span className="label flex-1">Daily Goal</span>
                <span className="text-sm font-medium text-white">{profile.daily_goal_minutes} minutes</span>
              </div>
            </div>
          </div>

          {/* Security */}
          <div className="panel">
            <div className="panel-header">
              <h2 className="heading-2">Security</h2>
              {profile.must_change_password && (
                <Badge variant="warning">
                  <span className="flex items-center gap-1">
                    <Icon name="AlertTriangle" size={12} />
                    Password change required
                  </span>
                </Badge>
              )}
            </div>
            <div className="panel-body space-y-4">
              {profile.must_change_password ? (
                <div className="space-y-4">
                  <p className="text-sm text-cockpit-400">
                    You must set a new password before continuing. Choose a strong password of at least 8 characters.
                  </p>
                  <div>
                    <label className="label">New Password</label>
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="••••••••"
                      className="input-field mt-2"
                    />
                  </div>
                  <div>
                    <label className="label">Confirm New Password</label>
                    <input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      className="input-field mt-2"
                    />
                  </div>
                  {passwordError && (
                    <div className="flex items-center gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-sm text-red-400">
                      <Icon name="AlertCircle" size={16} />
                      {passwordError}
                    </div>
                  )}
                  {passwordSuccess && (
                    <div className="flex items-center gap-2 p-3 rounded-lg bg-accent-500/10 border border-accent-500/20 text-sm text-accent-400">
                      <Icon name="CheckCircle2" size={16} />
                      Password updated successfully.
                    </div>
                  )}
                  <button
                    onClick={submitPasswordChange}
                    disabled={passwordSaving || !newPassword || !confirmPassword}
                    className="btn-primary flex items-center gap-2"
                  >
                    {passwordSaving ? <Spinner size="sm" /> : <Icon name="Lock" size={18} />}
                    Update Password
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Icon name="Shield" size={18} className="text-cockpit-400" />
                    <span className="text-sm text-cockpit-300">Password last set. Use the button below to change it.</span>
                  </div>
                  <button
                    onClick={() => {
                      setNewPassword('');
                      setConfirmPassword('');
                      setPasswordError(null);
                      setPasswordSuccess(false);
                    }}
                    className="btn-secondary flex items-center gap-2"
                  >
                    <Icon name="Lock" size={16} />
                    Change Password
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Sign out */}
          <div className="panel">
            <div className="panel-body">
              <button onClick={signOut} className="btn-danger flex items-center gap-2">
                <Icon name="LogOut" size={18} />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
