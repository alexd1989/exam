import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../context/RouterContext';
import { supabase } from '../lib/supabase';
import { Icon } from '../components/Icons';
import type { StudyTrack, Region, Subject } from '../types';

const TRACKS: { id: StudyTrack; label: string; icon: 'Plane' | 'Navigation' | 'GraduationCap' | 'HeartPulse'; description: string }[] = [
  { id: 'PPL', label: 'PPL Student', icon: 'Plane', description: 'Private Pilot License — your first step into the cockpit.' },
  { id: 'CPL', label: 'CPL Student', icon: 'Navigation', description: 'Commercial Pilot License — advanced training for a career in aviation.' },
  { id: 'ATPL', label: 'ATPL Student', icon: 'GraduationCap', description: 'Airline Transport Pilot License — the highest level of pilot certification.' },
  { id: 'CabinCrew', label: 'Cabin Crew Student', icon: 'HeartPulse', description: 'Cabin Crew certification — safety and service at altitude.' },
];

const REGIONS: { id: Region; label: string }[] = [
  { id: 'EASA', label: 'EASA' },
  { id: 'FAA', label: 'FAA' },
  { id: 'UK_CAA', label: 'UK CAA' },
  { id: 'Other', label: 'Other' },
];

const TRACK_TO_LICENSE: Record<StudyTrack, 'PPL' | 'CPL' | 'ATPL' | 'Cabin'> = {
  PPL: 'PPL',
  CPL: 'CPL',
  ATPL: 'ATPL',
  CabinCrew: 'Cabin',
};

const STEPS = ['Training Track', 'Region & Stage', 'Study Preferences', 'Review & Confirm'];

export function OnboardingPage() {
  const { completeOnboarding } = useAuth();
  const { navigate } = useRouter();

  const [step, setStep] = useState(1);
  const [track, setTrack] = useState<StudyTrack | null>(null);
  const [region, setRegion] = useState<Region | null>(null);
  const [stage, setStage] = useState('');
  const [org, setOrg] = useState('');
  const [examDate, setExamDate] = useState('');
  const [weeklyHours, setWeeklyHours] = useState(5);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([]);
  const [loadingSubjects, setLoadingSubjects] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!track) return;
    setLoadingSubjects(true);
    setSelectedSubjects([]);
    supabase
      .from('subjects')
      .select('*')
      .eq('license_type', TRACK_TO_LICENSE[track])
      .eq('is_published', true)
      .order('sort_order', { ascending: true })
      .then(({ data, error: queryError }) => {
        if (queryError) {
          console.error('Error loading subjects:', queryError);
        } else {
          setSubjects((data as Subject[]) ?? []);
        }
        setLoadingSubjects(false);
      });
  }, [track]);

  function toggleSubject(id: string) {
    setSelectedSubjects((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  }

  function canProceed(): boolean {
    if (step === 1) return track !== null;
    if (step === 2) return region !== null && stage.trim().length > 0;
    return true;
  }

  function next() {
    setError(null);
    if (step < 4) setStep(step + 1);
  }

  function back() {
    setError(null);
    if (step > 1) setStep(step - 1);
  }

  async function finish() {
    if (!track || !region) {
      setError('Please complete all required fields.');
      return;
    }
    setSubmitting(true);
    setError(null);
    const { error: submitError } = await completeOnboarding({
      study_track: track,
      region,
      training_stage: stage.trim(),
      current_subjects: selectedSubjects,
      exam_date: examDate || null,
      weekly_availability_hours: weeklyHours,
      training_org: org.trim() || null,
    });
    if (submitError) {
      setError(submitError);
      setSubmitting(false);
      return;
    }
    navigate('/dashboard');
  }

  const trackMeta = TRACKS.find((t) => t.id === track);
  const regionMeta = REGIONS.find((r) => r.id === region);

  return (
    <div className="min-h-screen bg-cockpit-950 grid-pattern flex items-start justify-center px-4 py-8">
      <div className="w-full max-w-2xl">
        {/* Header */}
        <div className="mb-6 text-center">
          <div className="inline-flex items-center gap-2 mb-3">
            <Icon name="Plane" size={22} className="text-sky-400" />
            <span className="text-sm font-bold tracking-widest text-sky-400 uppercase">Exam.aero</span>
          </div>
          <h1 className="heading-1">Welcome aboard</h1>
          <p className="mt-1 text-sm text-cockpit-400">Let's get your training profile configured.</p>
        </div>

        {/* Progress indicator */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            {STEPS.map((label, i) => {
              const n = i + 1;
              const done = n < step;
              const active = n === step;
              return (
                <div key={label} className="flex-1 flex flex-col items-center">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border transition-all duration-200 ${
                      done
                        ? 'bg-sky-500 border-sky-500 text-white'
                        : active
                        ? 'bg-sky-500/10 border-sky-500 text-sky-400'
                        : 'bg-cockpit-900 border-cockpit-700 text-cockpit-500'
                    }`}
                  >
                    {done ? <Icon name="Check" size={14} /> : n}
                  </div>
                  <span
                    className={`mt-1.5 text-[10px] font-medium uppercase tracking-wider text-center leading-tight ${
                      active ? 'text-sky-400' : done ? 'text-cockpit-300' : 'text-cockpit-600'
                    }`}
                  >
                    {label}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="flex items-center gap-1">
            {STEPS.map((_, i) => (
              <div
                key={i}
                className={`h-1 flex-1 rounded-full transition-all duration-200 ${
                  i + 1 <= step ? 'bg-sky-500' : 'bg-cockpit-800'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Step content */}
        <div className="panel">
          <div className="panel-header">
            <span className="text-sm font-semibold text-white">
              Step {step} of 4 — {STEPS[step - 1]}
            </span>
            <span className="badge-sky">{step}/4</span>
          </div>
          <div className="panel-body">
            {/* Step 1: Training Track */}
            {step === 1 && (
              <div>
                <h2 className="heading-2 mb-1">Select Your Training Track</h2>
                <p className="text-sm text-cockpit-400 mb-4">Choose the license path you're pursuing.</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {TRACKS.map((t) => {
                    const selected = track === t.id;
                    return (
                      <button
                        key={t.id}
                        onClick={() => setTrack(t.id)}
                        className={`text-left p-4 rounded-lg border transition-all duration-200 ${
                          selected
                            ? 'border-sky-500 bg-sky-500/10 ring-2 ring-sky-500/20'
                            : 'border-cockpit-700 bg-cockpit-900/50 hover:border-cockpit-600 hover:bg-cockpit-800/50'
                        }`}
                      >
                        <div className="flex items-center gap-3 mb-2">
                          <div
                            className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                              selected ? 'bg-sky-500 text-white' : 'bg-cockpit-800 text-cockpit-300'
                            }`}
                          >
                            <Icon name={t.icon} size={18} />
                          </div>
                          <span className={`font-semibold text-sm ${selected ? 'text-white' : 'text-cockpit-200'}`}>
                            {t.label}
                          </span>
                          {selected && <Icon name="CheckCircle2" size={16} className="text-sky-400 ml-auto" />}
                        </div>
                        <p className="text-xs text-cockpit-400 leading-relaxed">{t.description}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Step 2: Region & Stage */}
            {step === 2 && (
              <div className="space-y-5">
                <div>
                  <h2 className="heading-2 mb-1">Your Region & Stage</h2>
                  <p className="text-sm text-cockpit-400">Tell us where and how you're training.</p>
                </div>
                <div>
                  <span className="label">Regulatory Region</span>
                  <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {REGIONS.map((r) => {
                      const selected = region === r.id;
                      return (
                        <button
                          key={r.id}
                          onClick={() => setRegion(r.id)}
                          className={`px-3 py-2.5 rounded-lg text-sm font-semibold border transition-all duration-200 ${
                            selected
                              ? 'border-sky-500 bg-sky-500/10 text-sky-400 ring-2 ring-sky-500/20'
                              : 'border-cockpit-700 bg-cockpit-900/50 text-cockpit-300 hover:border-cockpit-600'
                          }`}
                        >
                          {r.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="stage">Current Training Stage</label>
                  <input
                    id="stage"
                    type="text"
                    value={stage}
                    onChange={(e) => setStage(e.target.value)}
                    placeholder="e.g., Ground school, Self-study, Exam preparation"
                    className="input-field mt-2"
                  />
                </div>
                <div>
                  <label className="label" htmlFor="org">Training Organization <span className="normal-case text-cockpit-600">(optional)</span></label>
                  <input
                    id="org"
                    type="text"
                    value={org}
                    onChange={(e) => setOrg(e.target.value)}
                    placeholder="e.g., Oxford Aviation Academy, L3Harris"
                    className="input-field mt-2"
                  />
                </div>
              </div>
            )}

            {/* Step 3: Study Preferences */}
            {step === 3 && (
              <div className="space-y-5">
                <div>
                  <h2 className="heading-2 mb-1">Study Preferences</h2>
                  <p className="text-sm text-cockpit-400">Help us tailor your study plan.</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="label" htmlFor="examDate">Exam Date <span className="normal-case text-cockpit-600">(optional)</span></label>
                    <input
                      id="examDate"
                      type="date"
                      value={examDate}
                      onChange={(e) => setExamDate(e.target.value)}
                      className="input-field mt-2"
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="weeklyHours">Weekly Availability (hours/week)</label>
                    <input
                      id="weeklyHours"
                      type="number"
                      min={1}
                      max={80}
                      value={weeklyHours}
                      onChange={(e) => setWeeklyHours(Math.max(1, parseInt(e.target.value) || 1))}
                      className="input-field mt-2"
                    />
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <span className="label">Current Subjects</span>
                    {selectedSubjects.length > 0 && (
                      <span className="badge-accent">{selectedSubjects.length} selected</span>
                    )}
                  </div>
                  <p className="text-xs text-cockpit-500 mt-1 mb-3">
                    Filtered for {trackMeta?.label ?? 'your track'}. Select all that apply.
                  </p>
                  {loadingSubjects ? (
                    <div className="flex items-center gap-2 text-sm text-cockpit-400 py-4">
                      <Icon name="RefreshCw" size={16} className="animate-spin" />
                      Loading subjects…
                    </div>
                  ) : subjects.length === 0 ? (
                    <div className="text-sm text-cockpit-500 py-4 text-center bg-cockpit-900/50 rounded-lg border border-cockpit-800">
                      No published subjects found for this track.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
                      {subjects.map((s) => {
                        const selected = selectedSubjects.includes(s.id);
                        return (
                          <button
                            key={s.id}
                            onClick={() => toggleSubject(s.id)}
                            className={`flex items-center gap-2 p-2.5 rounded-lg border text-left transition-all duration-200 ${
                              selected
                                ? 'border-sky-500 bg-sky-500/10'
                                : 'border-cockpit-700 bg-cockpit-900/50 hover:border-cockpit-600'
                            }`}
                          >
                            <div
                              className={`w-5 h-5 rounded flex items-center justify-center flex-shrink-0 ${
                                selected ? 'bg-sky-500 text-white' : 'border border-cockpit-600'
                              }`}
                            >
                              {selected && <Icon name="Check" size={12} />}
                            </div>
                            <span className={`text-sm font-medium truncate ${selected ? 'text-white' : 'text-cockpit-300'}`}>
                              {s.name}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Step 4: Review & Confirm */}
            {step === 4 && (
              <div className="space-y-5">
                <div>
                  <h2 className="heading-2 mb-1">Review & Confirm</h2>
                  <p className="text-sm text-cockpit-400">Check your details before we configure your dashboard.</p>
                </div>
                <div className="space-y-3">
                  <div className="flex items-start justify-between p-3 rounded-lg bg-cockpit-900/50 border border-cockpit-800">
                    <div className="flex items-center gap-3">
                      <Icon name={trackMeta?.icon ?? 'Plane'} size={18} className="text-sky-400" />
                      <div>
                        <div className="label">Training Track</div>
                        <div className="text-sm font-medium text-white mt-0.5">{trackMeta?.label ?? '—'}</div>
                      </div>
                    </div>
                    <button onClick={() => setStep(1)} className="text-xs text-sky-400 hover:text-sky-300 font-medium">Edit</button>
                  </div>
                  <div className="flex items-start justify-between p-3 rounded-lg bg-cockpit-900/50 border border-cockpit-800">
                    <div className="flex items-center gap-3">
                      <Icon name="Map" size={18} className="text-sky-400" />
                      <div>
                        <div className="label">Region</div>
                        <div className="text-sm font-medium text-white mt-0.5">{regionMeta?.label ?? '—'}</div>
                      </div>
                    </div>
                    <button onClick={() => setStep(2)} className="text-xs text-sky-400 hover:text-sky-300 font-medium">Edit</button>
                  </div>
                  <div className="flex items-start justify-between p-3 rounded-lg bg-cockpit-900/50 border border-cockpit-800">
                    <div className="flex items-center gap-3">
                      <Icon name="Target" size={18} className="text-sky-400" />
                      <div>
                        <div className="label">Training Stage</div>
                        <div className="text-sm font-medium text-white mt-0.5">{stage || '—'}</div>
                      </div>
                    </div>
                    <button onClick={() => setStep(2)} className="text-xs text-sky-400 hover:text-sky-300 font-medium">Edit</button>
                  </div>
                  <div className="flex items-start justify-between p-3 rounded-lg bg-cockpit-900/50 border border-cockpit-800">
                    <div className="flex items-center gap-3">
                      <Icon name="Building2" size={18} className="text-sky-400" />
                      <div>
                        <div className="label">Training Organization</div>
                        <div className="text-sm font-medium text-white mt-0.5">{org || '—'}</div>
                      </div>
                    </div>
                    <button onClick={() => setStep(2)} className="text-xs text-sky-400 hover:text-sky-300 font-medium">Edit</button>
                  </div>
                  <div className="flex items-start justify-between p-3 rounded-lg bg-cockpit-900/50 border border-cockpit-800">
                    <div className="flex items-center gap-3">
                      <Icon name="Calendar" size={18} className="text-sky-400" />
                      <div>
                        <div className="label">Exam Date</div>
                        <div className="text-sm font-medium text-white mt-0.5">
                          {examDate ? new Date(examDate).toLocaleDateString() : 'Not set'}
                        </div>
                      </div>
                    </div>
                    <button onClick={() => setStep(3)} className="text-xs text-sky-400 hover:text-sky-300 font-medium">Edit</button>
                  </div>
                  <div className="flex items-start justify-between p-3 rounded-lg bg-cockpit-900/50 border border-cockpit-800">
                    <div className="flex items-center gap-3">
                      <Icon name="Clock" size={18} className="text-sky-400" />
                      <div>
                        <div className="label">Weekly Availability</div>
                        <div className="text-sm font-medium text-white mt-0.5">{weeklyHours} hours/week</div>
                      </div>
                    </div>
                    <button onClick={() => setStep(3)} className="text-xs text-sky-400 hover:text-sky-300 font-medium">Edit</button>
                  </div>
                  <div className="p-3 rounded-lg bg-cockpit-900/50 border border-cockpit-800">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Icon name="BookOpen" size={18} className="text-sky-400" />
                        <div className="label">Current Subjects</div>
                      </div>
                      <button onClick={() => setStep(3)} className="text-xs text-sky-400 hover:text-sky-300 font-medium">Edit</button>
                    </div>
                    {selectedSubjects.length === 0 ? (
                      <div className="text-sm text-cockpit-500 mt-2">No subjects selected</div>
                    ) : (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {selectedSubjects.map((id) => {
                          const subj = subjects.find((s) => s.id === id);
                          return (
                            <span key={id} className="badge-neutral">
                              {subj?.name ?? id}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
                {error && (
                  <div className="flex items-center gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-sm text-red-400">
                    <Icon name="AlertCircle" size={16} />
                    {error}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer nav */}
          <div className="panel-header flex-row-reverse border-t border-b-0">
            <div className="flex items-center gap-2 w-full justify-between">
              <button
                onClick={back}
                disabled={step === 1}
                className="btn-secondary flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Icon name="ArrowLeft" size={16} />
                Back
              </button>
              {step < 4 ? (
                <button
                  onClick={next}
                  disabled={!canProceed()}
                  className="btn-primary flex items-center gap-2"
                >
                  Next
                  <Icon name="ArrowRight" size={16} />
                </button>
              ) : (
                <button
                  onClick={finish}
                  disabled={submitting}
                  className="btn-primary flex items-center gap-2"
                >
                  {submitting ? <Icon name="RefreshCw" size={16} className="animate-spin" /> : <Icon name="CheckCircle2" size={16} />}
                  Confirm & Continue
                </button>
              )}
            </div>
          </div>
        </div>

        <p className="mt-4 text-center text-xs text-cockpit-600">
          You can update these preferences later from your profile.
        </p>
      </div>
    </div>
  );
}
