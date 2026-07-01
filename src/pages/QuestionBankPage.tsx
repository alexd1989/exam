import { useEffect, useState, useMemo } from 'react';
import { Link, useRouter } from '../context/RouterContext';
import { supabase } from '../lib/supabase';
import { Card, Badge, Spinner, EmptyState } from '../components/ui';
import { Icon, getSubjectIcon, type IconName } from '../components/Icons';
import { useAuth } from '../context/AuthContext';
import type { Subject, Module, QuestionWithRelations, StudyTrack, LicenseType } from '../types';

const trackToLicense: Record<StudyTrack, LicenseType> = {
  PPL: 'PPL',
  CPL: 'CPL',
  ATPL: 'ATPL',
  CabinCrew: 'Cabin',
};

export function QuestionBankPage() {
  const { path } = useRouter();
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [modules, setModules] = useState<Module[]>([]);
  const [questions, setQuestions] = useState<QuestionWithRelations[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);
  const [selectedModule, setSelectedModule] = useState<string | null>(null);
  const [selectedDifficulty, setSelectedDifficulty] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const pageSize = 12;

  // Parse query params from path
  useEffect(() => {
    const queryStart = path.indexOf('?');
    if (queryStart >= 0) {
      const params = new URLSearchParams(path.slice(queryStart + 1));
      const subjectSlug = params.get('subject');
      if (subjectSlug) {
        const subject = subjects.find(s => s.slug === subjectSlug);
        if (subject) setSelectedSubject(subject.id);
      }
    } else {
      setSelectedSubject(null);
    }
  }, [path, subjects]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const [subRes, modRes] = await Promise.all([
        supabase.from('subjects').select('*').eq('is_published', true).order('sort_order'),
        supabase.from('modules').select('*').eq('is_published', true).order('sort_order'),
      ]);
      if (subRes.data) {
        const allSubjects = subRes.data as Subject[];
        if (profile?.study_track) {
          const license = trackToLicense[profile.study_track];
          setSubjects(allSubjects.filter(s => s.license_type === license || s.license_type === 'ATPL'));
        } else {
          setSubjects(allSubjects);
        }
      }
      if (modRes.data) setModules(modRes.data as Module[]);
      setLoading(false);
    })();
  }, []);

  useEffect(() => {
    (async () => {
      setLoading(true);
      let query = supabase
        .from('questions')
        .select('*, subject:subjects(*), module:modules(*)', { count: 'exact' })
        .eq('status', 'published')
        .order('created_at', { ascending: false })
        .range(page * pageSize, (page + 1) * pageSize - 1);

      if (selectedSubject) query = query.eq('subject_id', selectedSubject);
      if (selectedModule) query = query.eq('module_id', selectedModule);
      if (selectedDifficulty) query = query.eq('difficulty', selectedDifficulty);
      if (searchQuery) query = query.ilike('question_text', `%${searchQuery}%`);

      const { data, count } = await query;
      if (data) setQuestions(data as QuestionWithRelations[]);
      if (count !== null) setTotalCount(count);
      setLoading(false);
    })();
  }, [selectedSubject, selectedModule, selectedDifficulty, searchQuery, page]);

  const filteredModules = useMemo(() => {
    return modules.filter(m => !selectedSubject || m.subject_id === selectedSubject);
  }, [modules, selectedSubject]);

  const totalPages = Math.ceil(totalCount / pageSize);

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-6 py-6 lg:py-8">
      <div className="mb-6">
        <h1 className="text-2xl lg:text-3xl font-bold text-white">Question Bank</h1>
        <p className="mt-1 text-cockpit-400">Browse {totalCount} questions across all subjects</p>
      </div>

      {/* Filters */}
      <div className="mb-6 space-y-4">
        {/* Search */}
        <div className="relative">
          <Icon name="Search" size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-cockpit-500" />
          <input
            type="text"
            placeholder="Search questions..."
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setPage(0); }}
            className="input-field pl-11"
          />
        </div>

        {/* Subject filter */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => { setSelectedSubject(null); setSelectedModule(null); setPage(0); }}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${!selectedSubject ? 'bg-sky-500 text-white' : 'bg-cockpit-800 text-cockpit-300 hover:bg-cockpit-700'}`}
          >
            All Subjects
          </button>
          {subjects.map((s) => (
            <button
              key={s.id}
              onClick={() => { setSelectedSubject(s.id); setSelectedModule(null); setPage(0); }}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all flex items-center gap-1.5 ${selectedSubject === s.id ? 'bg-sky-500 text-white' : 'bg-cockpit-800 text-cockpit-300 hover:bg-cockpit-700'}`}
            >
              <Icon name={getSubjectIcon(s.icon)} size={14} />
              {s.name}
            </button>
          ))}
        </div>

        {/* Module & difficulty filters */}
        <div className="flex flex-wrap items-center gap-2">
          {filteredModules.length > 0 && (
            <select
              value={selectedModule || ''}
              onChange={(e) => { setSelectedModule(e.target.value || null); setPage(0); }}
              className="px-3 py-1.5 rounded-lg bg-cockpit-800 border border-cockpit-700 text-sm text-cockpit-200 focus:outline-none focus:border-sky-500"
            >
              <option value="">All Modules</option>
              {filteredModules.map(m => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
          )}
          <select
            value={selectedDifficulty || ''}
            onChange={(e) => { setSelectedDifficulty(e.target.value || null); setPage(0); }}
            className="px-3 py-1.5 rounded-lg bg-cockpit-800 border border-cockpit-700 text-sm text-cockpit-200 focus:outline-none focus:border-sky-500"
          >
            <option value="">All Difficulties</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </div>
      </div>

      {/* Questions list */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Spinner size="lg" />
        </div>
      ) : questions.length === 0 ? (
        <EmptyState
          icon={<Icon name="BookOpen" size={40} />}
          title="No questions found"
          description="Try adjusting your filters or search query."
        />
      ) : (
        <>
          <div className="grid md:grid-cols-2 gap-4">
            {questions.map((q) => (
              <QuestionCard key={q.id} question={q} />
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 mt-8">
              <button
                onClick={() => setPage(Math.max(0, page - 1))}
                disabled={page === 0}
                className="btn-ghost disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <Icon name="ArrowLeft" size={16} />
              </button>
              <span className="text-sm text-cockpit-400">
                Page {page + 1} of {totalPages}
              </span>
              <button
                onClick={() => setPage(Math.min(totalPages - 1, page + 1))}
                disabled={page >= totalPages - 1}
                className="btn-ghost disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <Icon name="ArrowRight" size={16} />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function QuestionCard({ question }: { question: QuestionWithRelations }) {
  const difficultyColors: Record<string, 'accent' | 'warning' | 'danger'> = {
    easy: 'accent',
    medium: 'warning',
    hard: 'danger',
  };
  const typeIcons: Record<string, IconName> = {
    single: 'CircleDot',
    multiple: 'ListChecks',
    image: 'Image',
    calculation: 'Hash',
    diagram: 'FileText',
  };

  return (
    <Link to={`/questions/${question.id}`} className="block">
      <Card className="hover:border-cockpit-600 transition-all duration-200 group h-full">
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-2">
            {question.subject && (
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center"
                style={{ backgroundColor: `${question.subject.color}15`, color: question.subject.color }}
              >
                <Icon name={getSubjectIcon(question.subject.icon)} size={16} />
              </div>
            )}
            <div>
              <div className="text-xs text-cockpit-400">{question.subject?.name}</div>
              {question.module && <div className="text-xs text-cockpit-500">{question.module.name}</div>}
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <Badge variant={difficultyColors[question.difficulty]}>{question.difficulty}</Badge>
          </div>
        </div>

        <p className="text-sm text-cockpit-200 line-clamp-3 mb-3 group-hover:text-white transition-colors">
          {question.question_text}
        </p>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Icon name={typeIcons[question.question_type] || 'CircleDot'} size={14} className="text-cockpit-500" />
            <span className="text-xs text-cockpit-500 capitalize">{question.question_type.replace('_', ' ')}</span>
          </div>
          {question.is_free && <Badge variant="accent">Free</Badge>}
        </div>
      </Card>
    </Link>
  );
}
