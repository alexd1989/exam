import { useEffect, useState } from 'react';
import { Link, useRouter } from '../context/RouterContext';
import { supabase } from '../lib/supabase';
import { Card, Badge, Spinner, EmptyState, Modal } from '../components/ui';
import { Icon, getSubjectIcon, type IconName } from '../components/Icons';
import { useAuth } from '../context/AuthContext';
import type { QuestionWithRelations, Explanation, Answer } from '../types';

export function QuestionDetailPage({ questionId }: { questionId: string }) {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const [loading, setLoading] = useState(true);
  const [question, setQuestion] = useState<QuestionWithRelations | null>(null);
  const [explanation, setExplanation] = useState<Explanation | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<Set<string>>(new Set());
  const [revealed, setRevealed] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [reportDesc, setReportDesc] = useState('');
  const [reportType, setReportType] = useState('error');

  useEffect(() => {
    (async () => {
      setLoading(true);
      const { data } = await supabase
        .from('questions')
        .select('*, subject:subjects(*), module:modules(*), answers:answers(*)')
        .eq('id', questionId)
        .maybeSingle();

      if (data) {
        const q = data as QuestionWithRelations;
        q.answers = (q.answers as Answer[]).sort((a, b) => a.sort_order - b.sort_order);
        setQuestion(q);

        const { data: explData } = await supabase
          .from('explanations')
          .select('*')
          .eq('question_id', questionId)
          .maybeSingle();
        if (explData) setExplanation(explData as Explanation);
      }

      if (user) {
        const { data: bookmark } = await supabase
          .from('bookmarks')
          .select('id')
          .eq('question_id', questionId)
          .eq('user_id', user.id)
          .maybeSingle();
        setIsBookmarked(!!bookmark);
      }

      setLoading(false);
    })();
  }, [questionId, user]);

  function toggleAnswer(answerId: string) {
    if (revealed) return;
    if (question?.question_type === 'multiple') {
      setSelectedAnswers(prev => {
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
    if (!question || selectedAnswers.size === 0) return;
    const correctIds = new Set(question.answers?.filter(a => a.is_correct).map(a => a.id) || []);
    const correct = selectedAnswers.size === correctIds.size && [...selectedAnswers].every(id => correctIds.has(id));
    setIsCorrect(correct);
    setRevealed(true);
  }

  async function toggleBookmark() {
    if (!user) {
      navigate('/login');
      return;
    }
    if (isBookmarked) {
      await supabase.from('bookmarks').delete().eq('question_id', questionId).eq('user_id', user.id);
      setIsBookmarked(false);
    } else {
      await supabase.from('bookmarks').insert({ question_id: questionId, user_id: user.id });
      await supabase.from('activity').insert({
        user_id: user.id,
        activity_type: 'bookmark',
        description: 'Bookmarked a question',
      });
      setIsBookmarked(true);
    }
  }

  async function submitReport() {
    if (!user || !reportDesc.trim()) return;
    await supabase.from('reports').insert({
      user_id: user.id,
      question_id: questionId,
      report_type: reportType,
      description: reportDesc,
    });
    setShowReport(false);
    setReportDesc('');
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!question) {
    return (
      <EmptyState
        icon={<Icon name="AlertCircle" size={40} />}
        title="Question not found"
        description="This question may have been removed or is not available."
        action={<Link to="/questions" className="btn-primary">Back to Question Bank</Link>}
      />
    );
  }

  const difficultyColors: Record<string, 'accent' | 'warning' | 'danger'> = {
    easy: 'accent', medium: 'warning', hard: 'danger',
  };

  return (
    <div className="max-w-4xl mx-auto px-4 lg:px-6 py-6 lg:py-8">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-cockpit-500 mb-6">
        <Link to="/questions" className="hover:text-cockpit-300">Question Bank</Link>
        <Icon name="ChevronRight" size={14} />
        {question.subject && <Link to={`/questions?subject=${question.subject.slug}`} className="hover:text-cockpit-300">{question.subject.name}</Link>
        }
      </div>

      {/* Question header */}
      <Card className="mb-4">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            {question.subject && (
              <div
                className="w-10 h-10 rounded-lg flex items-center justify-center"
                style={{ backgroundColor: `${question.subject.color}15`, color: question.subject.color }}
              >
                <Icon name={getSubjectIcon(question.subject.icon)} size={20} />
              </div>
            )}
            <div>
              <div className="text-sm font-medium text-white">{question.subject?.name}</div>
              {question.module && <div className="text-xs text-cockpit-400">{question.module.name}</div>}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={difficultyColors[question.difficulty]}>{question.difficulty}</Badge>
            <Badge variant="neutral">{question.question_type}</Badge>
          </div>
        </div>

        <p className="text-lg text-white leading-relaxed mb-4">{question.question_text}</p>

        {question.image_url && (
          <div className="mb-4 rounded-xl overflow-hidden border border-cockpit-800">
            <img src={question.image_url} alt="Question" className="w-full" />
          </div>
        )}

        {/* Answers */}
        <div className="space-y-2">
          {question.answers?.map((answer) => {
            const isSelected = selectedAnswers.has(answer.id);
            const showCorrect = revealed && answer.is_correct;
            const showIncorrect = revealed && isSelected && !answer.is_correct;

            return (
              <button
                key={answer.id}
                onClick={() => toggleAnswer(answer.id)}
                disabled={revealed}
                className={`w-full text-left p-4 rounded-xl border transition-all duration-200 ${
                  showCorrect
                    ? 'bg-accent-500/10 border-accent-500/40'
                    : showIncorrect
                    ? 'bg-danger-500/10 border-danger-500/40'
                    : isSelected
                    ? 'bg-sky-500/10 border-sky-500/40'
                    : 'bg-cockpit-900/50 border-cockpit-800 hover:border-cockpit-700'
                } ${revealed ? 'cursor-default' : 'cursor-pointer'}`}
              >
                <div className="flex items-start gap-3">
                  <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 mt-0.5 ${
                    showCorrect ? 'border-accent-500 bg-accent-500/20' :
                    showIncorrect ? 'border-danger-500 bg-danger-500/20' :
                    isSelected ? 'border-sky-500 bg-sky-500/20' : 'border-cockpit-600'
                  }`}>
                    {showCorrect && <Icon name="Check" size={14} className="text-accent-400" />}
                    {showIncorrect && <Icon name="X" size={14} className="text-danger-400" />}
                    {isSelected && !showCorrect && !showIncorrect && <div className="w-2 h-2 rounded-full bg-sky-400" />}
                  </div>
                  <span className="text-sm text-cockpit-100 flex-1">{answer.answer_text}</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Action buttons */}
        <div className="flex items-center justify-between mt-6 pt-4 border-t border-cockpit-800">
          <div className="flex items-center gap-2">
            <button onClick={toggleBookmark} className={`btn-ghost flex items-center gap-1.5 ${isBookmarked ? 'text-sky-400' : ''}`}>
              <Icon name="Bookmark" size={16} />
              {isBookmarked ? 'Saved' : 'Save'}
            </button>
            <button onClick={() => setShowReport(true)} className="btn-ghost flex items-center gap-1.5">
              <Icon name="Flag" size={16} />
              Report
            </button>
          </div>
          {!revealed ? (
            <button
              onClick={submitAnswer}
              disabled={selectedAnswers.size === 0}
              className="btn-primary flex items-center gap-2"
            >
              Submit Answer
            </button>
          ) : (
            <div className={`flex items-center gap-2 px-4 py-2 rounded-xl ${isCorrect ? 'bg-accent-500/10 text-accent-400' : 'bg-danger-500/10 text-danger-400'}`}>
              <Icon name={isCorrect ? 'CheckCircle2' : 'XCircle'} size={18} />
              <span className="font-semibold text-sm">{isCorrect ? 'Correct!' : 'Incorrect'}</span>
            </div>
          )}
        </div>
      </Card>

      {/* Explanation */}
      {revealed && explanation && (
        <Card className="animate-slide-up">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-8 h-8 rounded-lg bg-sky-500/10 text-sky-400 flex items-center justify-center">
              <Icon name="Lightbulb" size={18} />
            </div>
            <h2 className="text-lg font-semibold text-white">Explanation</h2>
          </div>

          {explanation.why_correct && (
            <ExplanationSection icon="CheckCircle2" title="Why this is correct" color="text-accent-400" content={explanation.why_correct} />
          )}
          {explanation.why_incorrect && (
            <ExplanationSection icon="XCircle" title="Why other answers are wrong" color="text-danger-400" content={explanation.why_incorrect} />
          )}
          {explanation.related_concepts && (
            <ExplanationSection icon="Brain" title="Related Concepts" color="text-sky-400" content={explanation.related_concepts} />
          )}
          {explanation.tips && (
            <ExplanationSection icon="Sparkles" title="Tips & Memory Aids" color="text-warning-400" content={explanation.tips} />
          )}
          {explanation.references && (
            <div className="mt-4 pt-4 border-t border-cockpit-800">
              <div className="flex items-center gap-2 text-xs text-cockpit-500">
                <Icon name="FileText" size={14} />
                <span>References: {explanation.references}</span>
              </div>
            </div>
          )}

          {/* Community features */}
          <div className="mt-4 pt-4 border-t border-cockpit-800 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button className="flex items-center gap-1.5 text-sm text-cockpit-400 hover:text-accent-400 transition-colors">
                <Icon name="ThumbsUp" size={16} />
                <span>Helpful ({explanation.upvotes})</span>
              </button>
              <button className="flex items-center gap-1.5 text-sm text-cockpit-400 hover:text-danger-400 transition-colors">
                <Icon name="ThumbsDown" size={16} />
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button className="btn-ghost text-xs flex items-center gap-1.5">
                <Icon name="Edit" size={14} />
                Suggest Edit
              </button>
            </div>
          </div>

          {/* AI placeholder */}
          <div className="mt-4 p-4 rounded-xl bg-cockpit-900/50 border border-cockpit-800 border-dashed">
            <div className="flex items-center gap-2 text-sm text-cockpit-500">
              <Icon name="Lock" size={16} className="text-warning-400" />
              <span className="font-medium">Ask AI for a deeper explanation</span>
              <Badge variant="warning">Premium</Badge>
            </div>
          </div>
        </Card>
      )}

      {/* Navigation */}
      <div className="flex items-center justify-between mt-6">
        <Link to="/questions" className="btn-ghost flex items-center gap-2">
          <Icon name="ArrowLeft" size={16} />
          Back to Questions
        </Link>
      </div>

      {/* Report modal */}
      <Modal open={showReport} onClose={() => setShowReport(false)} title="Report an Issue">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-cockpit-300 mb-1.5">Issue Type</label>
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
              className="input-field"
            >
              <option value="error">Factual Error</option>
              <option value="typo">Typo</option>
              <option value="outdated">Outdated Information</option>
              <option value="duplicate">Duplicate Question</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-cockpit-300 mb-1.5">Description</label>
            <textarea
              value={reportDesc}
              onChange={(e) => setReportDesc(e.target.value)}
              rows={4}
              placeholder="Describe the issue..."
              className="input-field resize-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setShowReport(false)} className="btn-secondary">Cancel</button>
            <button onClick={submitReport} disabled={!reportDesc.trim()} className="btn-primary">Submit Report</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function ExplanationSection({ icon, title, color, content }: { icon: IconName; title: string; color: string; content: string }) {
  return (
    <div className="mb-4">
      <div className="flex items-center gap-2 mb-1.5">
        <Icon name={icon} size={16} className={color} />
        <h3 className="text-sm font-semibold text-white">{title}</h3>
      </div>
      <p className="text-sm text-cockpit-300 leading-relaxed pl-6">{content}</p>
    </div>
  );
}
