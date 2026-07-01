import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { Card, Spinner, EmptyState, Badge, Modal } from '../components/ui';
import { Icon, getSubjectIcon } from '../components/Icons';
import type { Flashcard, Subject } from '../types';

export function FlashcardsPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [newFront, setNewFront] = useState('');
  const [newBack, setNewBack] = useState('');
  const [newSubjectId, setNewSubjectId] = useState<string | null>(null);
  const [reviewing, setReviewing] = useState<Flashcard | null>(null);
  const [showAnswer, setShowAnswer] = useState(false);

  useEffect(() => {
    if (!user) { setLoading(false); return; }
    (async () => {
      const [fcRes, subRes] = await Promise.all([
        supabase.from('flashcards').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
        supabase.from('subjects').select('*').eq('is_published', true).order('sort_order'),
      ]);
      if (fcRes.data) setFlashcards(fcRes.data as Flashcard[]);
      if (subRes.data) setSubjects(subRes.data as Subject[]);
      setLoading(false);
    })();
  }, [user]);

  async function createFlashcard() {
    if (!user || !newFront.trim() || !newBack.trim()) return;
    const { data } = await supabase.from('flashcards').insert({
      user_id: user.id,
      front: newFront,
      back: newBack,
      subject_id: newSubjectId,
    }).select('*').single();
    if (data) {
      setFlashcards([data as Flashcard, ...flashcards]);
      setShowCreate(false);
      setNewFront('');
      setNewBack('');
      setNewSubjectId(null);
    }
  }

  async function reviewCard(card: Flashcard, quality: 'again' | 'hard' | 'good' | 'easy') {
    if (!user) return;
    // Simplified SRS algorithm (SM-2)
    let { srs_interval, srs_ease_factor, srs_repetitions } = card;
    const qualityMap = { again: 0, hard: 3, good: 4, easy: 5 };
    const q = qualityMap[quality];

    if (q < 3) {
      srs_repetitions = 0;
      srs_interval = 1;
    } else {
      srs_repetitions += 1;
      if (srs_repetitions === 1) srs_interval = 1;
      else if (srs_repetitions === 2) srs_interval = 6;
      else srs_interval = Math.round(srs_interval * srs_ease_factor);
    }

    srs_ease_factor = Math.max(1.3, srs_ease_factor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));

    const nextReview = new Date();
    nextReview.setDate(nextReview.getDate() + srs_interval);

    await supabase.from('flashcards').update({
      srs_interval,
      srs_ease_factor,
      srs_repetitions,
      srs_next_review: nextReview.toISOString().split('T')[0],
      last_reviewed: new Date().toISOString().split('T')[0],
    }).eq('id', card.id);

    setFlashcards(prev => prev.filter(f => f.id !== card.id));
    setReviewing(null);
    setShowAnswer(false);
  }

  async function deleteCard(id: string) {
    await supabase.from('flashcards').delete().eq('id', id);
    setFlashcards(prev => prev.filter(f => f.id !== id));
  }

  if (loading) {
    return <div className="flex items-center justify-center min-h-[60vh]"><Spinner size="lg" /></div>;
  }

  if (!user) {
    return <div className="max-w-4xl mx-auto px-4 py-8"><EmptyState icon={<Icon name="Layers" size={40} />} title="Sign in to use Flashcards" description="Create and review flashcards with spaced repetition." /></div>;
  }

  const dueCards = flashcards.filter(f => new Date(f.srs_next_review) <= new Date());

  return (
    <div className="max-w-5xl mx-auto px-4 lg:px-6 py-6 lg:py-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl lg:text-3xl font-bold text-white">Flashcards</h1>
          <p className="mt-1 text-cockpit-400">Spaced repetition for long-term retention</p>
        </div>
        <button onClick={() => setShowCreate(true)} className="btn-primary flex items-center gap-2">
          <Icon name="Plus" size={18} />
          New Card
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <Card>
          <div className="text-sm text-cockpit-400">Total Cards</div>
          <div className="text-2xl font-bold text-white mt-1">{flashcards.length}</div>
        </Card>
        <Card>
          <div className="text-sm text-cockpit-400">Due Today</div>
          <div className="text-2xl font-bold text-warning-400 mt-1">{dueCards.length}</div>
        </Card>
        <Card>
          <div className="text-sm text-cockpit-400">Reviewed</div>
          <div className="text-2xl font-bold text-accent-400 mt-1">{flashcards.filter(f => f.last_reviewed).length}</div>
        </Card>
      </div>

      {/* Review button */}
      {dueCards.length > 0 && (
        <Card className="mb-6 bg-gradient-to-r from-sky-500/10 to-accent-500/10 border-sky-500/20">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-sky-500/20 text-sky-400 flex items-center justify-center">
                <Icon name="Brain" size={24} />
              </div>
              <div>
                <h2 className="font-semibold text-white">{dueCards.length} cards due for review</h2>
                <p className="text-sm text-cockpit-400">Start your review session now</p>
              </div>
            </div>
            <button
              onClick={() => { setReviewing(dueCards[0]); setShowAnswer(false); }}
              className="btn-primary flex items-center gap-2"
            >
              <Icon name="Play" size={18} />
              Start Review
            </button>
          </div>
        </Card>
      )}

      {/* Flashcards list */}
      {flashcards.length === 0 ? (
        <EmptyState
          icon={<Icon name="Layers" size={40} />}
          title="No flashcards yet"
          description="Create flashcards to study with spaced repetition. Link them to questions or subjects for easy organization."
          action={<button onClick={() => setShowCreate(true)} className="btn-primary">Create Your First Card</button>}
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {flashcards.map((card) => {
            const subject = subjects.find(s => s.id === card.subject_id);
            return (
              <Card key={card.id} className="group">
                <div className="flex items-start justify-between mb-3">
                  {subject ? (
                    <Badge variant="neutral">
                      <Icon name={getSubjectIcon(subject.icon)} size={12} />
                      {subject.name}
                    </Badge>
                  ) : <span />}
                  <button onClick={() => deleteCard(card.id)} className="text-cockpit-600 hover:text-danger-400 transition-colors opacity-0 group-hover:opacity-100">
                    <Icon name="Trash2" size={16} />
                  </button>
                </div>
                <div className="mb-2">
                  <div className="text-xs text-cockpit-500 mb-1">Front</div>
                  <p className="text-sm text-white font-medium line-clamp-3">{card.front}</p>
                </div>
                <div className="pt-2 border-t border-cockpit-800">
                  <div className="text-xs text-cockpit-500 mb-1">Back</div>
                  <p className="text-sm text-cockpit-300 line-clamp-2">{card.back}</p>
                </div>
                <div className="mt-3 flex items-center gap-2 text-xs text-cockpit-500">
                  <Icon name="Repeat" size={12} />
                  <span>Next: {new Date(card.srs_next_review).toLocaleDateString()}</span>
                  <span>·</span>
                  <span>Rep: {card.srs_repetitions}</span>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create modal */}
      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Create Flashcard">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-cockpit-300 mb-1.5">Front (Question)</label>
            <textarea value={newFront} onChange={(e) => setNewFront(e.target.value)} rows={3} placeholder="What is the ISA lapse rate?" className="input-field resize-none" />
          </div>
          <div>
            <label className="block text-sm font-medium text-cockpit-300 mb-1.5">Back (Answer)</label>
            <textarea value={newBack} onChange={(e) => setNewBack(e.target.value)} rows={3} placeholder="1.98°C per 1000 ft" className="input-field resize-none" />
          </div>
          <div>
            <label className="block text-sm font-medium text-cockpit-300 mb-1.5">Subject (optional)</label>
            <select value={newSubjectId || ''} onChange={(e) => setNewSubjectId(e.target.value || null)} className="input-field">
              <option value="">No subject</option>
              {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setShowCreate(false)} className="btn-secondary">Cancel</button>
            <button onClick={createFlashcard} disabled={!newFront.trim() || !newBack.trim()} className="btn-primary">Create Card</button>
          </div>
        </div>
      </Modal>

      {/* Review modal */}
      <Modal open={!!reviewing} onClose={() => { setReviewing(null); setShowAnswer(false); }} title="Review Flashcard" size="lg">
        {reviewing && (
          <div>
            <div className="mb-4 text-center">
              <div className="text-xs text-cockpit-500 mb-2">Question</div>
              <p className="text-lg text-white font-medium">{reviewing.front}</p>
            </div>

            {!showAnswer ? (
              <button onClick={() => setShowAnswer(true)} className="btn-secondary w-full flex items-center justify-center gap-2">
                <Icon name="Eye" size={18} />
                Show Answer
              </button>
            ) : (
              <>
                <div className="mb-6 p-4 rounded-xl bg-cockpit-900/50 border border-cockpit-800 text-center">
                  <div className="text-xs text-cockpit-500 mb-2">Answer</div>
                  <p className="text-lg text-white">{reviewing.back}</p>
                </div>
                <div className="text-sm text-cockpit-400 text-center mb-3">How well did you know this?</div>
                <div className="grid grid-cols-4 gap-2">
                  <button onClick={() => reviewCard(reviewing, 'again')} className="p-3 rounded-xl bg-danger-500/10 text-danger-400 hover:bg-danger-500/20 transition-colors text-sm font-medium">
                    Again
                  </button>
                  <button onClick={() => reviewCard(reviewing, 'hard')} className="p-3 rounded-xl bg-warning-500/10 text-warning-400 hover:bg-warning-500/20 transition-colors text-sm font-medium">
                    Hard
                  </button>
                  <button onClick={() => reviewCard(reviewing, 'good')} className="p-3 rounded-xl bg-sky-500/10 text-sky-400 hover:bg-sky-500/20 transition-colors text-sm font-medium">
                    Good
                  </button>
                  <button onClick={() => reviewCard(reviewing, 'easy')} className="p-3 rounded-xl bg-accent-500/10 text-accent-400 hover:bg-accent-500/20 transition-colors text-sm font-medium">
                    Easy
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
