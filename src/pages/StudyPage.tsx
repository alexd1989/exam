import { useEffect, useState, useCallback, useRef } from 'react';
import { Link, useRouter } from '../context/RouterContext';
import { supabase } from '../lib/supabase';
import { Card, Spinner, EmptyState, ProgressBar, Modal } from '../components/ui';
import { Icon, getSubjectIcon, type IconName } from '../components/Icons';
import { useAuth } from '../context/AuthContext';
import type {
  QuestionWithRelations,
  Answer,
  Explanation,
  Subject,
  StudyMode,
  ExamQuestionState,
} from '../types';

// ─── Helpers ────────────────────────────────────────────────────────────────

const EXAM_DURATION_SECONDS = 60 * 60; // 60 minutes
const PASS_THRESHOLD = 75;

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, totalSeconds);
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const m = Math.floor(s / 60);
  const sec = s % 60;
  if (m === 0) return `${sec}s`;
  return `${m}m ${sec}s`;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ─── Mode configuration ─────────────────────────────────────────────────────

const modeConfig: Record<
  StudyMode,
  { title: string; icon: IconName; description: string; instantExplain: boolean; timed: boolean }
> = {
  learning: { title: 'Learning Mode', icon: 'GraduationCap', description: 'Study with instant explanations after each question', instantExplain: true, timed: false },
  exam: { title: 'Exam Mode', icon: 'ClipboardList', description: 'Timed exam simulation with results at the end', instantExplain: false, timed: true },
  quick_quiz: { title: 'Quick Quiz', icon: 'Zap', description: '10 random questions to test your knowledge', instantExplain: true, timed: false },
  weak_topic: { title: 'Weak Topic Practice', icon: 'Target', description: 'Focus on your weakest areas', instantExplain: true, timed: false },
  bookmarked: { title: 'Bookmarked Questions', icon: 'Bookmark', description: 'Review your saved questions', instantExplain: true, timed: false },
  incorrect: { title: 'Incorrect Answers', icon: 'XCircle', description: 'Review questions you got wrong', instantExplain: true, timed: false },
};

// ─── Main component ──────────────────────────────────────────────────────────

export function StudyPage({ mode }: { mode: StudyMode }) {
  const { user } = useAuth();
  const { path, navigate } = useRouter();
  const config = modeConfig[mode];

  // Shared state
  const [loading, setLoading] = useState(true);
  const [questions, setQuestions] = useState<QuestionWithRelations[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [sessionStartTime, setSessionStartTime] = useState<number>(0);

  // Linear-mode state (learning / quick_quiz / weak_topic / bookmarked / incorrect)
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Set<string>>(new Set());
  const [revealed, setRevealed] = useState(false);
  const [explanation, setExplanation] = useState<Explanation | null>(null);
  const [results, setResults] = useState<{ questionId: string; correct: boolean; selectedIds: string[] }[]>([]);
  const [showResults, setShowResults] = useState(false);

  // Exam-mode state
  const isExam = mode === 'exam';
  const [examStates, setExamStates] = useState<Record<string, ExamQuestionState>>({});
  const [examIndex, setExamIndex] = useState(0);
  const [timeLeft, setTimeLeft] = useState(EXAM_DURATION_SECONDS);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [examFinished, setExamFinished] = useState(false);
  const [examResults, setExamResults] = useState<
    { questionId: string; correct: boolean; selectedIds: string[]; subjectId: string; subjectName: string; flagged: boolean }[]
  >([]);
  const [showReviewIncorrect, setShowReviewIncorrect] = useState(false);
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ─── Parse subject from query params ──────────────────────────────────────
  useEffect(() => {
    const queryStart = path.indexOf('?');
    if (queryStart >= 0) {
      const params = new URLSearchParams(path.slice(queryStart + 1));
      const subjectSlug = params.get('subject');
      if (subjectSlug) {
        const subject = subjects.find((s) => s.slug === subjectSlug);
        if (subject) setSelectedSubjectId(subject.id);
      }
    }
  }, [path, subjects]);

  // ─── Load subjects ─────────────────────────────────────────────────────────
  useEffect(() => {
    supabase
      .from('subjects')
      .select('*')
      .eq('is_published', true)
      .order('sort_order')
      .then(({ data }) => {
        if (data) setSubjects(data as Subject[]);
      });
  }, []);

  // ─── Load questions ───────────────────────────────────────────────────────
  const loadQuestions = useCallback(async () => {
    if (!user && (mode === 'bookmarked' || mode === 'incorrect' || mode === 'weak_topic')) {
      navigate('/login');
      return;
    }

    setLoading(true);
    let query = supabase
      .from('questions')
      .select('*, subject:subjects(*), module:modules(*), answers:answers(*)')
      .eq('status', 'published');

    if (mode === 'quick_quiz') {
      query = query.order('created_at', { ascending: false }).limit(10);
    } else if (mode === 'learning' || mode === 'exam') {
      if (selectedSubjectId) {
        query = query.eq('subject_id', selectedSubjectId).limit(20);
      } else {
        query = query.limit(20);
      }
    } else if (mode === 'weak_topic' && user) {
      const { data: sessions } = await supabase
        .from('study_sessions')
        .select('subject_id, correct_answers, total_questions')
        .eq('user_id', user.id)
        .eq('completed', true);

      if (sessions && sessions.length > 0) {
        const subjectPerf: Record<string, { correct: number; total: number }> = {};
        sessions.forEach((s) => {
          if (s.subject_id) {
            if (!subjectPerf[s.subject_id]) subjectPerf[s.subject_id] = { correct: 0, total: 0 };
            subjectPerf[s.subject_id].correct += s.correct_answers;
            subjectPerf[s.subject_id].total += s.total_questions;
          }
        });
        const weakSubjectIds = Object.entries(subjectPerf)
          .map(([id, p]) => ({ id, accuracy: p.total > 0 ? p.correct / p.total : 0 }))
          .sort((a, b) => a.accuracy - b.accuracy)
          .slice(0, 3)
          .map((s) => s.id);

        if (weakSubjectIds.length > 0) {
          query = query.in('subject_id', weakSubjectIds).limit(15);
        }
      }
    } else if (mode === 'bookmarked' && user) {
      const { data: bookmarks } = await supabase
        .from('bookmarks')
        .select('question_id')
        .eq('user_id', user.id);

      if (bookmarks && bookmarks.length > 0) {
        query = query.in('id', bookmarks.map((b) => b.question_id));
      } else {
        setQuestions([]);
        setLoading(false);
        return;
      }
    } else if (mode === 'incorrect' && user) {
      const { data: sessions } = await supabase
        .from('study_sessions')
        .select('question_ids, correct_answers, total_questions')
        .eq('user_id', user.id)
        .eq('completed', true)
        .order('created_at', { ascending: false })
        .limit(20);

      if (sessions && sessions.length > 0) {
        query = query.limit(15);
      }
    }

    const { data } = await query;
    if (data) {
      const qs = (data as QuestionWithRelations[]).map((q) => ({
        ...q,
        answers: (q.answers as Answer[]).sort((a, b) => a.sort_order - b.sort_order),
      }));
      if (mode === 'quick_quiz') {
        setQuestions(shuffle(qs));
      } else {
        setQuestions(qs);
      }

      // Initialize exam state if exam mode
      if (mode === 'exam') {
        const states: Record<string, ExamQuestionState> = {};
        qs.forEach((q, i) => {
          states[q.id] = {
            questionId: q.id,
            selectedAnswerIds: new Set<string>(),
            flagged: false,
            visited: i === 0,
            answered: false,
          };
        });
        setExamStates(states);
        setExamIndex(0);
        setTimeLeft(EXAM_DURATION_SECONDS);
        setExamFinished(false);
        setExamResults([]);
        setShowReviewIncorrect(false);
        setShowSubmitModal(false);
      }
    }
    setSessionStartTime(Date.now());
    setLoading(false);
  }, [mode, user, selectedSubjectId, navigate]);

  useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  // ─── Exam timer ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!isExam || examFinished || showResults) return;

    timerRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          // Auto-submit when time runs out
          submitExam(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isExam, examFinished, showResults]);

  // ─── Linear mode helpers ───────────────────────────────────────────────────
  const currentQuestion = isExam ? questions[examIndex] : questions[currentIndex];

  async function loadExplanation(questionId: string) {
    const { data } = await supabase
      .from('explanations')
      .select('*')
      .eq('question_id', questionId)
      .maybeSingle();
    if (data) setExplanation(data as Explanation);
    else setExplanation(null);
  }

  function toggleAnswer(answerId: string) {
    if (!currentQuestion) return;
    if (isExam) {
      // In exam mode, always allow changing answers
      setExamStates((prev) => {
        const state = prev[currentQuestion.id];
        if (!state) return prev;
        const next = new Set(state.selectedAnswerIds);
        if (currentQuestion.question_type === 'multiple') {
          if (next.has(answerId)) next.delete(answerId);
          else next.add(answerId);
        } else {
          next.clear();
          next.add(answerId);
        }
        return {
          ...prev,
          [currentQuestion.id]: {
            ...state,
            selectedAnswerIds: next,
            answered: next.size > 0,
          },
        };
      });
      return;
    }

    if (revealed && config.instantExplain) return;
    if (currentQuestion.question_type === 'multiple') {
      setSelectedAnswers((prev) => {
        const next = new Set(prev);
        if (next.has(answerId)) next.delete(answerId);
        else next.add(answerId);
        return next;
      });
    } else {
      setSelectedAnswers(new Set([answerId]));
    }
  }

  function submitAnswer() {
    if (!currentQuestion || selectedAnswers.size === 0) return;
    const correctIds = new Set(currentQuestion.answers?.filter((a) => a.is_correct).map((a) => a.id) || []);
    const correct = selectedAnswers.size === correctIds.size && [...selectedAnswers].every((id) => correctIds.has(id));

    setResults((prev) => {
      const filtered = prev.filter((r) => r.questionId !== currentQuestion.id);
      return [...filtered, { questionId: currentQuestion.id, correct, selectedIds: [...selectedAnswers] }];
    });

    if (config.instantExplain) {
      setRevealed(true);
      loadExplanation(currentQuestion.id);
    } else {
      nextQuestion();
    }
  }

  function nextQuestion() {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(currentIndex + 1);
      setSelectedAnswers(new Set());
      setRevealed(false);
      setExplanation(null);
    } else {
      finishLinearSession();
    }
  }

  async function finishLinearSession() {
    if (!user) {
      setShowResults(true);
      return;
    }

    const correctCount = results.filter((r) => r.correct).length;
    const totalTime = Math.round((Date.now() - sessionStartTime) / 1000);
    const scorePct = results.length > 0 ? Math.round((correctCount / results.length) * 100) : 0;

    const { data: sessionData } = await supabase
      .from('study_sessions')
      .insert({
        user_id: user.id,
        subject_id: selectedSubjectId || (currentQuestion?.subject_id ?? null),
        mode,
        total_questions: results.length,
        correct_answers: correctCount,
        incorrect_answers: results.length - correctCount,
        time_spent_seconds: totalTime,
        score_percentage: scorePct,
        question_ids: results.map((r) => r.questionId),
        completed: true,
        completed_at: new Date().toISOString(),
      })
      .select('*')
      .single();

    if (sessionData) {
      await supabase.from('activity').insert({
        user_id: user.id,
        activity_type: 'quiz_complete',
        description: `Completed ${config.title} with ${scorePct}% score`,
        metadata: { session_id: sessionData.id, score: scorePct },
      });
    }

    setShowResults(true);
  }

  // ─── Exam mode helpers ─────────────────────────────────────────────────────
  function goToExamQuestion(index: number) {
    if (index < 0 || index >= questions.length) return;
    setExamIndex(index);
    setExamStates((prev) => {
      const q = questions[index];
      if (!q) return prev;
      const state = prev[q.id];
      if (!state) return prev;
      return {
        ...prev,
        [q.id]: { ...state, visited: true },
      };
    });
    setMobilePanelOpen(false);
  }

  function nextExamQuestion() {
    if (examIndex < questions.length - 1) goToExamQuestion(examIndex + 1);
  }

  function prevExamQuestion() {
    if (examIndex > 0) goToExamQuestion(examIndex - 1);
  }

  function toggleFlag() {
    if (!currentQuestion) return;
    setExamStates((prev) => {
      const state = prev[currentQuestion.id];
      if (!state) return prev;
      return {
        ...prev,
        [currentQuestion.id]: { ...state, flagged: !state.flagged },
      };
    });
  }

  function submitExam(auto = false) {
    if (timerRef.current) clearInterval(timerRef.current);

    const graded = questions.map((q) => {
      const state = examStates[q.id];
      const selectedIds = state ? [...state.selectedAnswerIds] : [];
      const correctIds = new Set(q.answers?.filter((a) => a.is_correct).map((a) => a.id) || []);
      const correct =
        selectedIds.length > 0 &&
        selectedIds.length === correctIds.size &&
        selectedIds.every((id) => correctIds.has(id));
      return {
        questionId: q.id,
        correct,
        selectedIds,
        subjectId: q.subject_id,
        subjectName: q.subject?.name ?? 'Unknown',
        flagged: state?.flagged ?? false,
      };
    });

    setExamResults(graded);
    setExamFinished(true);
    saveExamSession(graded, auto);
  }

  async function saveExamSession(
    graded: { questionId: string; correct: boolean; subjectId: string; subjectName: string; flagged: boolean }[],
    auto: boolean
  ) {
    if (!user) return;

    const correctCount = graded.filter((r) => r.correct).length;
    const totalTime = EXAM_DURATION_SECONDS - timeLeft;
    const scorePct = graded.length > 0 ? Math.round((correctCount / graded.length) * 100) : 0;

    const { data: sessionData } = await supabase
      .from('study_sessions')
      .insert({
        user_id: user.id,
        subject_id: selectedSubjectId || (currentQuestion?.subject_id ?? null),
        mode,
        total_questions: graded.length,
        correct_answers: correctCount,
        incorrect_answers: graded.length - correctCount,
        time_spent_seconds: totalTime,
        score_percentage: scorePct,
        question_ids: graded.map((r) => r.questionId),
        completed: true,
        completed_at: new Date().toISOString(),
      })
      .select('*')
      .single();

    if (sessionData) {
      await supabase.from('activity').insert({
        user_id: user.id,
        activity_type: 'quiz_complete',
        description: `${auto ? 'Auto-submitted' : 'Completed'} ${config.title} with ${scorePct}% score`,
        metadata: { session_id: sessionData.id, score: scorePct, auto_submitted: auto },
      });
    }
  }

  // ─── Derived exam stats ────────────────────────────────────────────────────
  const examAnsweredCount = Object.values(examStates).filter((s) => s.answered).length;
  const examRemainingCount = questions.length - examAnsweredCount;
  const examFlaggedCount = Object.values(examStates).filter((s) => s.flagged).length;

  // ─── Loading ───────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] bg-cockpit-950">
        <Spinner size="lg" />
      </div>
    );
  }

  // ─── Subject selection (learning / exam) ──────────────────────────────────
  if ((mode === 'learning' || mode === 'exam') && !selectedSubjectId && questions.length === 0) {
    return (
      <div className="min-h-screen bg-cockpit-950">
        <div className="max-w-4xl mx-auto px-4 lg:px-6 py-6 lg:py-8">
          <div className="mb-6">
            <h1 className="heading-1 flex items-center gap-3">
              <Icon name={config.icon} size={28} className="text-sky-400" />
              {config.title}
            </h1>
            <p className="mt-1 text-cockpit-400">{config.description}</p>
          </div>

          <Card>
            <h2 className="heading-2 mb-4">Choose a Subject</h2>
            <div className="grid sm:grid-cols-2 gap-3">
              {subjects.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setSelectedSubjectId(s.id)}
                  className="flex items-center gap-3 p-4 rounded-xl bg-cockpit-900/50 hover:bg-cockpit-800/50 transition-colors border border-cockpit-800 hover:border-cockpit-600 text-left"
                >
                  <div
                    className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
                    style={{ backgroundColor: `${s.color}15`, color: s.color }}
                  >
                    <Icon name={getSubjectIcon(s.icon)} size={20} />
                  </div>
                  <div>
                    <div className="font-medium text-white text-sm">{s.name}</div>
                    <div className="text-xs text-cockpit-500">{s.license_type}</div>
                  </div>
                </button>
              ))}
            </div>
            {selectedSubjectId && (
              <button onClick={loadQuestions} className="btn-primary mt-4 w-full">
                Start Studying
              </button>
            )}
          </Card>
        </div>
      </div>
    );
  }

  // ─── No questions ─────────────────────────────────────────────────────────
  if (questions.length === 0) {
    return (
      <div className="min-h-screen bg-cockpit-950">
        <div className="max-w-4xl mx-auto px-4 lg:px-6 py-6 lg:py-8">
          <EmptyState
            icon={<Icon name={config.icon} size={40} />}
            title="No questions available"
            description={
              mode === 'bookmarked'
                ? "You haven't bookmarked any questions yet."
                : 'Try a different subject or mode.'
            }
            action={
              <Link to="/questions" className="btn-primary">
                Browse Questions
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  // ─── Exam results screen ───────────────────────────────────────────────────
  if (isExam && examFinished) {
    return <ExamResultsScreen
      questions={questions}
      examResults={examResults}
      timeSpent={EXAM_DURATION_SECONDS - timeLeft}
      showReviewIncorrect={showReviewIncorrect}
      setShowReviewIncorrect={setShowReviewIncorrect}
      onRestart={() => {
        loadQuestions();
      }}
      user={user}
    />;
  }

  // ─── Linear results screen ─────────────────────────────────────────────────
  if (showResults && !isExam) {
    const correctCount = results.filter((r) => r.correct).length;
    const scorePct = results.length > 0 ? Math.round((correctCount / results.length) * 100) : 0;
    return (
      <div className="min-h-screen bg-cockpit-950">
        <div className="max-w-2xl mx-auto px-4 lg:px-6 py-6 lg:py-8">
          <Card className="text-center">
            <div
              className={`w-20 h-20 rounded-full mx-auto flex items-center justify-center mb-4 ${
                scorePct >= PASS_THRESHOLD
                  ? 'bg-accent-500/10'
                  : scorePct >= 50
                  ? 'bg-warning-500/10'
                  : 'bg-danger-500/10'
              }`}
            >
              <Icon
                name={scorePct >= PASS_THRESHOLD ? 'Trophy' : 'Target'}
                size={40}
                className={
                  scorePct >= PASS_THRESHOLD
                    ? 'text-accent-400'
                    : scorePct >= 50
                    ? 'text-warning-400'
                    : 'text-danger-400'
                }
              />
            </div>
            <h1 className="heading-1 mb-2">{scorePct}%</h1>
            <p className="text-cockpit-400 mb-6">{config.title} Complete</p>

            <div className="grid grid-cols-3 gap-4 mb-6">
              <div className="p-4 rounded-xl bg-cockpit-900/50">
                <div className="text-2xl font-bold text-white">{results.length}</div>
                <div className="text-xs text-cockpit-400">Total</div>
              </div>
              <div className="p-4 rounded-xl bg-accent-500/10">
                <div className="text-2xl font-bold text-accent-400">{correctCount}</div>
                <div className="text-xs text-cockpit-400">Correct</div>
              </div>
              <div className="p-4 rounded-xl bg-danger-500/10">
                <div className="text-2xl font-bold text-danger-400">{results.length - correctCount}</div>
                <div className="text-xs text-cockpit-400">Incorrect</div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button
                onClick={() => {
                  loadQuestions();
                  setCurrentIndex(0);
                  setResults([]);
                  setShowResults(false);
                }}
                className="btn-primary flex items-center gap-2 justify-center"
              >
                <Icon name="RotateCcw" size={18} />
                Try Again
              </button>
              {user && (
                <Link to="/dashboard" className="btn-secondary flex items-center gap-2 justify-center">
                  <Icon name="LayoutDashboard" size={18} />
                  Dashboard
                </Link>
              )}
            </div>
          </Card>
        </div>
      </div>
    );
  }

  // ─── Exam mode screen ──────────────────────────────────────────────────────
  if (isExam) {
    const examCurrent = questions[examIndex];
    const examCurrentState = examCurrent ? examStates[examCurrent.id] : undefined;
    const timeLow = timeLeft < 300;

    return (
      <div className="min-h-screen bg-cockpit-950">
        {/* Top bar */}
        <div className="border-b border-cockpit-800 bg-cockpit-900/50 sticky top-0 z-30">
          <div className="max-w-7xl mx-auto px-4 lg:px-6 py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Icon name={config.icon} size={22} className="text-sky-400" />
              <div>
                <h1 className="text-sm font-bold text-white">{config.title}</h1>
                <p className="text-xs text-cockpit-400">
                  Question {examIndex + 1} of {questions.length}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {/* Timer */}
              <div
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border font-mono text-sm font-bold transition-colors ${
                  timeLow
                    ? 'border-danger-500/50 bg-danger-500/10 text-danger-400 animate-pulse'
                    : 'border-cockpit-700 bg-cockpit-900 text-sky-400'
                }`}
              >
                <Icon name="Clock" size={16} />
                {formatClock(timeLeft)}
              </div>
              <button
                onClick={() => setShowSubmitModal(true)}
                className="btn-danger text-sm"
              >
                <Icon name="Send" size={16} />
                <span className="hidden sm:inline">Submit Exam</span>
              </button>
              <button
                onClick={() => navigate('/study')}
                className="btn-ghost text-xs"
                title="Exit exam"
              >
                <Icon name="X" size={16} />
              </button>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 lg:px-6 py-6">
          <div className="grid lg:grid-cols-[1fr_340px] gap-6">
            {/* Left: question content */}
            <div>
              {examCurrent && (
                <Card>
                  {examCurrent.subject && (
                    <div className="flex items-center gap-2 mb-4">
                      <div
                        className="w-8 h-8 rounded-lg flex items-center justify-center"
                        style={{
                          backgroundColor: `${examCurrent.subject.color}15`,
                          color: examCurrent.subject.color,
                        }}
                      >
                        <Icon name={getSubjectIcon(examCurrent.subject.icon)} size={16} />
                      </div>
                      <span className="text-sm text-cockpit-400">{examCurrent.subject.name}</span>
                      {examCurrent.module && (
                        <span className="text-xs text-cockpit-500">· {examCurrent.module.name}</span>
                      )}
                      <span className="badge-neutral ml-auto">
                        {examCurrent.question_type === 'multiple' ? 'Multiple answer' : 'Single answer'}
                      </span>
                    </div>
                  )}

                  <p className="text-lg text-white leading-relaxed mb-6">{examCurrent.question_text}</p>

                  {examCurrent.image_url && (
                    <div className="mb-4 rounded-xl overflow-hidden border border-cockpit-800">
                      <img src={examCurrent.image_url} alt="Question" className="w-full" />
                    </div>
                  )}

                  <div className="space-y-2">
                    {examCurrent.answers?.map((answer) => {
                      const isSelected = examCurrentState?.selectedAnswerIds.has(answer.id) ?? false;
                      return (
                        <button
                          key={answer.id}
                          onClick={() => toggleAnswer(answer.id)}
                          className={`w-full text-left p-4 rounded-xl border transition-all duration-200 ${
                            isSelected
                              ? 'bg-sky-500/10 border-sky-500/40'
                              : 'bg-cockpit-900/50 border-cockpit-800 hover:border-cockpit-700'
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <div
                              className={`w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 mt-0.5 ${
                                isSelected ? 'border-sky-500 bg-sky-500/20' : 'border-cockpit-600'
                              }`}
                            >
                              {isSelected && <div className="w-2 h-2 rounded-full bg-sky-400" />}
                            </div>
                            <span className="text-sm text-cockpit-100 flex-1">{answer.answer_text}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Exam action bar */}
                  <div className="flex items-center justify-between mt-6 pt-4 border-t border-cockpit-800 gap-3">
                    <button
                      onClick={prevExamQuestion}
                      disabled={examIndex === 0}
                      className="btn-secondary flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <Icon name="ArrowLeft" size={18} />
                      <span className="hidden sm:inline">Previous</span>
                    </button>

                    <button
                      onClick={toggleFlag}
                      className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                        examCurrentState?.flagged
                          ? 'bg-warning-500/15 text-warning-400 border border-warning-500/40'
                          : 'bg-cockpit-800 text-cockpit-300 border border-cockpit-700 hover:border-warning-500/40 hover:text-warning-400'
                      }`}
                    >
                      <Icon name="Flag" size={16} />
                      {examCurrentState?.flagged ? 'Flagged' : 'Flag for review'}
                    </button>

                    {examIndex < questions.length - 1 ? (
                      <button onClick={nextExamQuestion} className="btn-primary flex items-center gap-2">
                        <span className="hidden sm:inline">Next</span>
                        <Icon name="ArrowRight" size={18} />
                      </button>
                    ) : (
                      <button onClick={() => setShowSubmitModal(true)} className="btn-primary flex items-center gap-2">
                        <Icon name="Check" size={18} />
                        <span className="hidden sm:inline">Finish</span>
                      </button>
                    )}
                  </div>
                </Card>
              )}
            </div>

            {/* Right: exam panel (desktop) */}
            <div className="hidden lg:block">
              <ExamSidePanel
                questions={questions}
                examStates={examStates}
                examIndex={examIndex}
                timeLeft={timeLeft}
                answeredCount={examAnsweredCount}
                remainingCount={examRemainingCount}
                flaggedCount={examFlaggedCount}
                onJump={goToExamQuestion}
                onSubmit={() => setShowSubmitModal(true)}
              />
            </div>
          </div>
        </div>

        {/* Mobile panel toggle */}
        <button
          onClick={() => setMobilePanelOpen(true)}
          className="lg:hidden fixed bottom-4 right-4 z-40 w-14 h-14 rounded-full bg-sky-500 text-white shadow-lg flex items-center justify-center"
        >
          <Icon name="ListChecks" size={24} />
        </button>

        {/* Mobile drawer */}
        {mobilePanelOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex justify-end">
            <div className="absolute inset-0 bg-black/60" onClick={() => setMobilePanelOpen(false)} />
            <div className="relative w-[85%] max-w-sm bg-cockpit-900 border-l border-cockpit-800 overflow-y-auto p-4">
              <div className="flex items-center justify-between mb-4">
                <h2 className="heading-2">Exam Panel</h2>
                <button onClick={() => setMobilePanelOpen(false)} className="text-cockpit-400 hover:text-white">
                  <Icon name="X" size={20} />
                </button>
              </div>
              <ExamSidePanel
                questions={questions}
                examStates={examStates}
                examIndex={examIndex}
                timeLeft={timeLeft}
                answeredCount={examAnsweredCount}
                remainingCount={examRemainingCount}
                flaggedCount={examFlaggedCount}
                onJump={goToExamQuestion}
                onSubmit={() => {
                  setMobilePanelOpen(false);
                  setShowSubmitModal(true);
                }}
              />
            </div>
          </div>
        )}

        {/* Submit confirmation modal */}
        <Modal open={showSubmitModal} onClose={() => setShowSubmitModal(false)} title="Submit Exam?">
          <div className="space-y-4">
            <div className="flex items-start gap-3 p-4 rounded-xl bg-cockpit-800/50 border border-cockpit-700">
              <Icon name="AlertTriangle" size={20} className="text-warning-400 flex-shrink-0 mt-0.5" />
              <div className="text-sm text-cockpit-200">
                <p className="mb-2">
                  <span className="badge-warning mr-1">{examRemainingCount}</span> unanswered question
                  {examRemainingCount !== 1 ? 's' : ''}
                </p>
                <p>
                  <span className="badge-warning mr-1">{examFlaggedCount}</span> flagged question
                  {examFlaggedCount !== 1 ? 's' : ''}
                </p>
              </div>
            </div>
            <p className="text-sm text-cockpit-300">Are you sure you want to finish?</p>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setShowSubmitModal(false)} className="btn-secondary">
                Return to Exam
              </button>
              <button
                onClick={() => {
                  setShowSubmitModal(false);
                  submitExam(false);
                }}
                className="btn-danger"
              >
                Submit Exam
              </button>
            </div>
          </div>
        </Modal>
      </div>
    );
  }

  // ─── Linear mode question screen ───────────────────────────────────────────
  return (
    <div className="min-h-screen bg-cockpit-950">
      <div className="max-w-3xl mx-auto px-4 lg:px-6 py-6 lg:py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Icon name={config.icon} size={24} className="text-sky-400" />
            <div>
              <h1 className="text-lg font-bold text-white">{config.title}</h1>
              <p className="text-xs text-cockpit-400">
                Question {currentIndex + 1} of {questions.length}
              </p>
            </div>
          </div>
          <button onClick={() => navigate('/study')} className="btn-ghost text-xs">
            <Icon name="X" size={16} />
            Exit
          </button>
        </div>

        {/* Progress */}
        <div className="mb-6">
          <ProgressBar value={currentIndex + (revealed ? 1 : 0)} max={questions.length} />
        </div>

        {/* Question */}
        {currentQuestion && (
          <Card>
            {currentQuestion.subject && (
              <div className="flex items-center gap-2 mb-4">
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center"
                  style={{
                    backgroundColor: `${currentQuestion.subject.color}15`,
                    color: currentQuestion.subject.color,
                  }}
                >
                  <Icon name={getSubjectIcon(currentQuestion.subject.icon)} size={16} />
                </div>
                <span className="text-sm text-cockpit-400">{currentQuestion.subject.name}</span>
                {currentQuestion.module && (
                  <span className="text-xs text-cockpit-500">· {currentQuestion.module.name}</span>
                )}
              </div>
            )}

            <p className="text-lg text-white leading-relaxed mb-6">{currentQuestion.question_text}</p>

            {currentQuestion.image_url && (
              <div className="mb-4 rounded-xl overflow-hidden border border-cockpit-800">
                <img src={currentQuestion.image_url} alt="Question" className="w-full" />
              </div>
            )}

            <div className="space-y-2">
              {currentQuestion.answers?.map((answer) => {
                const isSelected = selectedAnswers.has(answer.id);
                const showCorrect = revealed && answer.is_correct;
                const showIncorrect = revealed && isSelected && !answer.is_correct;

                return (
                  <button
                    key={answer.id}
                    onClick={() => toggleAnswer(answer.id)}
                    disabled={revealed && config.instantExplain}
                    className={`w-full text-left p-4 rounded-xl border transition-all duration-200 ${
                      showCorrect
                        ? 'bg-accent-500/10 border-accent-500/40'
                        : showIncorrect
                        ? 'bg-danger-500/10 border-danger-500/40'
                        : isSelected
                        ? 'bg-sky-500/10 border-sky-500/40'
                        : 'bg-cockpit-900/50 border-cockpit-800 hover:border-cockpit-700'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 mt-0.5 ${
                          showCorrect
                            ? 'border-accent-500 bg-accent-500/20'
                            : showIncorrect
                            ? 'border-danger-500 bg-danger-500/20'
                            : isSelected
                            ? 'border-sky-500 bg-sky-500/20'
                            : 'border-cockpit-600'
                        }`}
                      >
                        {showCorrect && <Icon name="Check" size={14} className="text-accent-400" />}
                        {showIncorrect && <Icon name="X" size={14} className="text-danger-400" />}
                        {isSelected && !showCorrect && !showIncorrect && (
                          <div className="w-2 h-2 rounded-full bg-sky-400" />
                        )}
                      </div>
                      <span className="text-sm text-cockpit-100 flex-1">{answer.answer_text}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Action buttons */}
            <div className="flex items-center justify-between mt-6 pt-4 border-t border-cockpit-800">
              {!revealed || !config.instantExplain ? (
                <button
                  onClick={submitAnswer}
                  disabled={selectedAnswers.size === 0}
                  className="btn-primary disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {config.instantExplain ? 'Submit & Check' : 'Next Question'}
                </button>
              ) : (
                <button onClick={nextQuestion} className="btn-primary flex items-center gap-2">
                  {currentIndex < questions.length - 1 ? 'Next Question' : 'Finish'}
                  <Icon name="ArrowRight" size={18} />
                </button>
              )}
            </div>
          </Card>
        )}

        {/* Explanation (learning mode) */}
        {revealed && config.instantExplain && explanation && (
          <Card className="mt-4 animate-slide-up">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-lg bg-sky-500/10 text-sky-400 flex items-center justify-center">
                <Icon name="Lightbulb" size={18} />
              </div>
              <h2 className="heading-2">Explanation</h2>
            </div>
            {explanation.why_correct && (
              <ExpSection icon="CheckCircle2" title="Why correct" color="text-accent-400" content={explanation.why_correct} />
            )}
            {explanation.why_incorrect && (
              <ExpSection icon="XCircle" title="Why others are wrong" color="text-danger-400" content={explanation.why_incorrect} />
            )}
            {explanation.tips && (
              <ExpSection icon="Sparkles" title="Memory Aid" color="text-warning-400" content={explanation.tips} />
            )}
            {explanation.references && (
              <div className="mt-3 pt-3 border-t border-cockpit-800 flex items-center gap-2 text-xs text-cockpit-500">
                <Icon name="FileText" size={14} />
                <span>{explanation.references}</span>
              </div>
            )}
          </Card>
        )}
      </div>
    </div>
  );
}

// ─── Exam side panel ──────────────────────────────────────────────────────────

function ExamSidePanel({
  questions,
  examStates,
  examIndex,
  timeLeft,
  answeredCount,
  remainingCount,
  flaggedCount,
  onJump,
  onSubmit,
}: {
  questions: QuestionWithRelations[];
  examStates: Record<string, ExamQuestionState>;
  examIndex: number;
  timeLeft: number;
  answeredCount: number;
  remainingCount: number;
  flaggedCount: number;
  onJump: (index: number) => void;
  onSubmit: () => void;
}) {
  const timeLow = timeLeft < 300;

  return (
    <div className="space-y-4">
      {/* Timer card */}
      <Card>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-cockpit-400 uppercase tracking-wide">Time Remaining</span>
          <Icon name="Clock" size={16} className={timeLow ? 'text-danger-400' : 'text-sky-400'} />
        </div>
        <div
          className={`font-mono text-3xl font-bold ${timeLow ? 'text-danger-400 animate-pulse' : 'text-white'}`}
        >
          {formatClock(timeLeft)}
        </div>
      </Card>

      {/* Progress card */}
      <Card>
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-medium text-cockpit-400 uppercase tracking-wide">Progress</span>
          <span className="text-xs text-cockpit-300">
            {answeredCount}/{questions.length}
          </span>
        </div>
        <ProgressBar value={answeredCount} max={questions.length} color={answeredCount === questions.length ? 'accent' : 'sky'} />
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-2">
        <div className="p-3 rounded-lg bg-accent-500/10 border border-accent-500/20 text-center">
          <div className="text-lg font-bold text-accent-400">{answeredCount}</div>
          <div className="text-xs text-cockpit-400">Answered</div>
        </div>
        <div className="p-3 rounded-lg bg-cockpit-800/50 border border-cockpit-700 text-center">
          <div className="text-lg font-bold text-cockpit-200">{remainingCount}</div>
          <div className="text-xs text-cockpit-400">Remaining</div>
        </div>
        <div className="p-3 rounded-lg bg-warning-500/10 border border-warning-500/20 text-center">
          <div className="text-lg font-bold text-warning-400">{flaggedCount}</div>
          <div className="text-xs text-cockpit-400">Flagged</div>
        </div>
      </div>

      {/* Question grid */}
      <Card>
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-medium text-cockpit-400 uppercase tracking-wide">Questions</span>
        </div>
        <div className="grid grid-cols-5 gap-2">
          {questions.map((q, i) => {
            const state = examStates[q.id];
            const isCurrent = i === examIndex;
            const isAnswered = state?.answered ?? false;
            const isFlagged = state?.flagged ?? false;

            let cls = 'bg-cockpit-800 border-cockpit-700 text-cockpit-300';
            if (isAnswered && isFlagged) {
              cls = 'bg-accent-500/15 border-warning-500/50 text-accent-300';
            } else if (isAnswered) {
              cls = 'bg-accent-500/15 border-accent-500/40 text-accent-300';
            } else if (isFlagged) {
              cls = 'bg-warning-500/15 border-warning-500/40 text-warning-300';
            }

            if (isCurrent) {
              cls = cls + ' ring-2 ring-sky-500 ring-offset-2 ring-offset-cockpit-900';
            }

            return (
              <button
                key={q.id}
                onClick={() => onJump(i)}
                className={`relative h-9 rounded-lg border text-sm font-medium transition-all hover:scale-105 ${cls}`}
              >
                {i + 1}
                {isFlagged && (
                  <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-warning-500 border border-cockpit-900" />
                )}
              </button>
            );
          })}
        </div>

        {/* Legend */}
        <div className="mt-4 pt-3 border-t border-cockpit-800 space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-cockpit-400">
            <span className="w-4 h-4 rounded border-2 border-sky-500 ring-1 ring-sky-500/50" />
            Current
          </div>
          <div className="flex items-center gap-2 text-xs text-cockpit-400">
            <span className="w-4 h-4 rounded bg-accent-500/15 border border-accent-500/40" />
            Answered
          </div>
          <div className="flex items-center gap-2 text-xs text-cockpit-400">
            <span className="w-4 h-4 rounded bg-cockpit-800 border border-cockpit-700" />
            Unanswered
          </div>
          <div className="flex items-center gap-2 text-xs text-cockpit-400">
            <span className="w-4 h-4 rounded bg-warning-500/15 border border-warning-500/40" />
            Flagged
          </div>
        </div>
      </Card>

      {/* Submit button */}
      <button onClick={onSubmit} className="btn-danger w-full flex items-center justify-center gap-2">
        <Icon name="Send" size={18} />
        Submit Exam
      </button>
    </div>
  );
}

// ─── Exam results screen ─────────────────────────────────────────────────────

function ExamResultsScreen({
  questions,
  examResults,
  timeSpent,
  showReviewIncorrect,
  setShowReviewIncorrect,
  onRestart,
  user,
}: {
  questions: QuestionWithRelations[];
  examResults: { questionId: string; correct: boolean; selectedIds: string[]; subjectId: string; subjectName: string; flagged: boolean }[];
  timeSpent: number;
  showReviewIncorrect: boolean;
  setShowReviewIncorrect: (v: boolean) => void;
  onRestart: () => void;
  user: { id: string } | null;
}) {
  const total = examResults.length;
  const correctCount = examResults.filter((r) => r.correct).length;
  const incorrectCount = total - correctCount;
  const scorePct = total > 0 ? Math.round((correctCount / total) * 100) : 0;
  const passed = scorePct >= PASS_THRESHOLD;

  // Subject breakdown
  const subjectMap: Record<string, { correct: number; total: number }> = {};
  examResults.forEach((r) => {
    if (!subjectMap[r.subjectName]) subjectMap[r.subjectName] = { correct: 0, total: 0 };
    subjectMap[r.subjectName].total += 1;
    if (r.correct) subjectMap[r.subjectName].correct += 1;
  });

  // Flagged performance
  const flaggedResults = examResults.filter((r) => r.flagged);
  const flaggedCorrect = flaggedResults.filter((r) => r.correct).length;

  // Incorrect questions for review
  const incorrectResults = examResults.filter((r) => !r.correct);

  return (
    <div className="min-h-screen bg-cockpit-950">
      <div className="max-w-3xl mx-auto px-4 lg:px-6 py-6 lg:py-8">
        {/* Score header */}
        <Card className="text-center mb-6">
          <div
            className={`w-20 h-20 rounded-full mx-auto flex items-center justify-center mb-4 ${
              passed ? 'bg-accent-500/10' : 'bg-danger-500/10'
            }`}
          >
            <Icon
              name={passed ? 'Award' : 'AlertTriangle'}
              size={40}
              className={passed ? 'text-accent-400' : 'text-danger-400'}
            />
          </div>
          <h1 className="heading-1 mb-1">{scorePct}%</h1>
          <div className="mb-4">
            {passed ? (
              <span className="badge-accent text-sm px-3 py-1">PASSED</span>
            ) : (
              <span className="badge-danger text-sm px-3 py-1">FAILED</span>
            )}
          </div>
          <p className="text-cockpit-400 text-sm">
            {passed
              ? `Congratulations! You passed with a score of ${scorePct}%.`
              : `You need ${PASS_THRESHOLD}% to pass. Keep practicing!`}
          </p>
        </Card>

        {/* Summary stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          <Card className="text-center">
            <div className="text-2xl font-bold text-white">{total}</div>
            <div className="text-xs text-cockpit-400 mt-1">Total</div>
          </Card>
          <Card className="text-center">
            <div className="text-2xl font-bold text-accent-400">{correctCount}</div>
            <div className="text-xs text-cockpit-400 mt-1">Correct</div>
          </Card>
          <Card className="text-center">
            <div className="text-2xl font-bold text-danger-400">{incorrectCount}</div>
            <div className="text-xs text-cockpit-400 mt-1">Incorrect</div>
          </Card>
          <Card className="text-center">
            <div className="text-2xl font-bold text-sky-400">{formatDuration(timeSpent)}</div>
            <div className="text-xs text-cockpit-400 mt-1">Time Spent</div>
          </Card>
        </div>

        {/* Subject breakdown */}
        <Card className="mb-6">
          <div className="flex items-center gap-2 mb-4">
            <Icon name="BarChart2" size={18} className="text-sky-400" />
            <h2 className="heading-2">Subject Breakdown</h2>
          </div>
          <div className="space-y-3">
            {Object.entries(subjectMap).map(([name, stats]) => {
              const pct = Math.round((stats.correct / stats.total) * 100);
              return (
                <div key={name}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm text-cockpit-200">{name}</span>
                    <span className="text-xs text-cockpit-400">
                      {stats.correct}/{stats.total} ({pct}%)
                    </span>
                  </div>
                  <ProgressBar
                    value={stats.correct}
                    max={stats.total}
                    color={pct >= PASS_THRESHOLD ? 'accent' : pct >= 50 ? 'warning' : 'danger'}
                    size="sm"
                  />
                </div>
              );
            })}
          </div>
        </Card>

        {/* Flagged performance */}
        {flaggedResults.length > 0 && (
          <Card className="mb-6">
            <div className="flex items-center gap-2 mb-4">
              <Icon name="Flag" size={18} className="text-warning-400" />
              <h2 className="heading-2">Flagged Questions</h2>
            </div>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div>
                <div className="text-2xl font-bold text-warning-400">{flaggedResults.length}</div>
                <div className="text-xs text-cockpit-400">Flagged</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-accent-400">{flaggedCorrect}</div>
                <div className="text-xs text-cockpit-400">Correct</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-danger-400">{flaggedResults.length - flaggedCorrect}</div>
                <div className="text-xs text-cockpit-400">Incorrect</div>
              </div>
            </div>
          </Card>
        )}

        {/* Review incorrect answers */}
        {showReviewIncorrect && incorrectResults.length > 0 && (
          <Card className="mb-6">
            <div className="flex items-center gap-2 mb-4">
              <Icon name="XCircle" size={18} className="text-danger-400" />
              <h2 className="heading-2">Incorrect Answers ({incorrectResults.length})</h2>
            </div>
            <div className="space-y-4">
              {incorrectResults.map((r) => {
                const q = questions.find((qq) => qq.id === r.questionId);
                if (!q) return null;
                const correctAnswers = q.answers?.filter((a) => a.is_correct) || [];
                return (
                  <div key={r.questionId} className="p-4 rounded-xl bg-cockpit-900/50 border border-cockpit-800">
                    <div className="flex items-start gap-2 mb-3">
                      <span className="badge-danger flex-shrink-0">Incorrect</span>
                      {r.flagged && <span className="badge-warning flex-shrink-0">Flagged</span>}
                    </div>
                    <p className="text-sm text-white leading-relaxed mb-3">{q.question_text}</p>
                    <div className="space-y-1.5">
                      <div className="text-xs text-cockpit-400 mb-1">Correct answer(s):</div>
                      {correctAnswers.map((a) => (
                        <div key={a.id} className="flex items-center gap-2 text-sm text-accent-300">
                          <Icon name="Check" size={14} />
                          {a.answer_text}
                        </div>
                      ))}
                      {r.selectedIds.length > 0 && (
                        <>
                          <div className="text-xs text-cockpit-400 mt-2 mb-1">Your answer(s):</div>
                          {r.selectedIds.map((sid) => {
                            const ans = q.answers?.find((a) => a.id === sid);
                            return (
                              <div key={sid} className="flex items-center gap-2 text-sm text-danger-300">
                                <Icon name="X" size={14} />
                                {ans?.answer_text ?? 'Unknown'}
                              </div>
                            );
                          })}
                        </>
                      )}
                      {r.selectedIds.length === 0 && (
                        <div className="text-sm text-cockpit-500 mt-2">No answer selected</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        )}

        {/* Action buttons */}
        <div className="flex flex-col sm:flex-row gap-3">
          {incorrectResults.length > 0 && (
            <button
              onClick={() => setShowReviewIncorrect(!showReviewIncorrect)}
              className="btn-secondary flex items-center gap-2 justify-center"
            >
              <Icon name="Eye" size={18} />
              {showReviewIncorrect ? 'Hide Incorrect' : 'Review Incorrect Answers'}
            </button>
          )}
          <button onClick={onRestart} className="btn-primary flex items-center gap-2 justify-center">
            <Icon name="RotateCcw" size={18} />
            Restart Exam
          </button>
          {user && (
            <Link to="/dashboard" className="btn-secondary flex items-center gap-2 justify-center">
              <Icon name="LayoutDashboard" size={18} />
              Dashboard
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Explanation section (linear mode) ───────────────────────────────────────

function ExpSection({
  icon,
  title,
  color,
  content,
}: {
  icon: IconName;
  title: string;
  color: string;
  content: string;
}) {
  return (
    <div className="mb-3">
      <div className="flex items-center gap-2 mb-1">
        <Icon name={icon} size={16} className={color} />
        <h3 className="text-sm font-semibold text-white">{title}</h3>
      </div>
      <p className="text-sm text-cockpit-300 leading-relaxed pl-6">{content}</p>
    </div>
  );
}
