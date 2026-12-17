import React, { useEffect, useMemo, useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  FileText,
  GraduationCap,
  KeyRound,
  Lock,
  Play,
  Send,
  Target,
} from 'lucide-react';
import {
  buildPaper1Catalog,
  PAPER1_SECTIONS,
  Paper1FullPaperItem,
  Paper1SubjectId,
  Paper1SubjectTestItem,
} from '../data/paper1TestCatalog';
import {
  buildPaper2Catalog,
  getPaper2SectionsForStream,
  PAPER2_PATTERN_BLUEPRINT,
  Paper2FullPaperItem,
  Paper2Stream,
  Paper2SubjectId,
  Paper2SubjectTestItem,
  PaperSectionMeta,
} from '../data/paper2TestCatalog';
import { db } from '../lib/firebase';
import { saveOfflineAttempt } from '../lib/offlineStorage';
import { MCQQuestion, TestAttempt, UserProfile } from '../types';
import { Paper2AnswerKeyModal } from './Paper2AnswerKeyModal';

interface MockTestEngineProps {
  user: UserProfile;
  questions: MCQQuestion[];
  loadingQuestions?: boolean;
  attempts: TestAttempt[];
  onAttemptSaved: (attempt: TestAttempt) => void;
  onOpenUpgrade: () => void;
}

const OPTION_LABELS = ['अ', 'ब', 'क', 'ड'];

type Paper1HubTab = 'full_papers' | 'subject_tests';
type Paper2HubTab = 'full_papers' | 'subject_tests' | 'pattern';

interface ActiveSession {
  title: string;
  subjectId: string;
  questions: MCQQuestion[];
  totalSeconds: number;
  unseenCount: number;
  isStructuredSet: boolean;
  isFullPaper: boolean;
  sections?: PaperSectionMeta[];
}

interface AnswerKeyTarget {
  title: string;
  subtitle: string;
  questions: MCQQuestion[];
  sections?: PaperSectionMeta[];
  onStartTest?: () => void;
}

export const MockTestEngine: React.FC<MockTestEngineProps> = ({
  user,
  questions,
  loadingQuestions = false,
  attempts,
  onAttemptSaved,
  onOpenUpgrade,
}) => {
  const isPaidUser = user.plan === 'paid';
  // Deterministic Paper I catalog: 20 tests x 5 subjects (30 Qs) + 10 Full Papers (150 Qs)
  const paper1Catalog = useMemo(
    () => (user.level === 'primary' ? buildPaper1Catalog(questions) : null),
    [user.level, questions]
  );

  // Deterministic Paper II catalog: 5 Full Papers per stream (150 Qs) + 10 Subject Tests x 6 subjects (30 Qs)
  const paper2Catalog = useMemo(
    () => (user.level === 'secondary' ? buildPaper2Catalog(questions) : null),
    [user.level, questions]
  );

  // Map best stats per test title for Paper I & Paper II cards
  const attemptStatsByTitle = useMemo(() => {
    const map = new Map<string, { count: number; bestScore: number; total: number; bestPct: number }>();
    for (const att of attempts) {
      const key = att.testTitle.trim();
      const prev = map.get(key);
      if (!prev) {
        map.set(key, {
          count: 1,
          bestScore: att.score,
          total: att.total,
          bestPct: att.percentage,
        });
      } else {
        map.set(key, {
          count: prev.count + 1,
          bestScore: Math.max(prev.bestScore, att.score),
          total: att.total,
          bestPct: Math.max(prev.bestPct, att.percentage),
        });
      }
    }
    return map;
  }, [attempts]);

  // Count how many times each question was already seen across prior mock tests
  const seenCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const att of attempts) {
      for (const rec of att.answerRecords) {
        const qId = rec.split(':')[0];
        if (qId) {
          counts.set(qId, (counts.get(qId) || 0) + 1);
        }
      }
    }
    return counts;
  }, [attempts]);

  const [paper1Tab, setPaper1Tab] = useState<Paper1HubTab>('full_papers');
  const [selectedPaper1Subject, setSelectedPaper1Subject] = useState<Paper1SubjectId>('marathi');

  const [paper2Stream, setPaper2Stream] = useState<Paper2Stream>(() =>
    user.stream === 'social_science' ? 'social_science' : 'science_math'
  );
  const [paper2Tab, setPaper2Tab] = useState<Paper2HubTab>('full_papers');
  const [selectedPaper2Subject, setSelectedPaper2Subject] = useState<Paper2SubjectId>(() =>
    user.stream === 'social_science' ? 'social_science' : 'maths_p2'
  );
  const [answerKeyTarget, setAnswerKeyTarget] = useState<AnswerKeyTarget | null>(null);

  const [session, setSession] = useState<ActiveSession | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [paletteSectionIdx, setPaletteSectionIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  useEffect(() => {
    if (user.stream === 'social_science' || user.stream === 'science_math') {
      setPaper2Stream(user.stream);
      setSelectedPaper2Subject(user.stream === 'social_science' ? 'social_science' : 'maths_p2');
    }
  }, [user.stream]);

  // Sync palette section automatically when stepping across 30-Q blocks in 150-Q Full Paper
  useEffect(() => {
    if (!session?.isFullPaper) return;
    const secIdx = Math.min(4, Math.floor(currentIdx / 30));
    setPaletteSectionIdx(secIdx);
  }, [currentIdx, session?.isFullPaper]);

  const startPaper1SubjectTest = (item: Paper1SubjectTestItem) => {
    if (item.questions.length === 0) return;
    const unseenCount = item.questions.filter((q) => (seenCounts.get(q.id) || 0) === 0).length;
    setSession({
      title: item.title,
      subjectId: item.subjectId,
      questions: item.questions,
      totalSeconds: item.durationSeconds,
      unseenCount,
      isStructuredSet: true,
      isFullPaper: false,
    });
    setCurrentIdx(0);
    setPaletteSectionIdx(0);
    setAnswers({});
    setSecondsLeft(item.durationSeconds);
  };

  const startPaper1FullPaper = (paper: Paper1FullPaperItem) => {
    if (paper.questions.length === 0) return;
    const unseenCount = paper.questions.filter((q) => (seenCounts.get(q.id) || 0) === 0).length;
    setSession({
      title: paper.title,
      subjectId: paper.subjectId,
      questions: paper.questions,
      totalSeconds: paper.durationSeconds,
      unseenCount,
      isStructuredSet: true,
      isFullPaper: paper.questions.length === 150,
      sections: PAPER1_SECTIONS,
    });
    setCurrentIdx(0);
    setPaletteSectionIdx(0);
    setAnswers({});
    setSecondsLeft(paper.durationSeconds);
  };

  const startPaper2SubjectTest = (item: Paper2SubjectTestItem) => {
    if (item.questions.length === 0) return;
    const unseenCount = item.questions.filter((q) => (seenCounts.get(q.id) || 0) === 0).length;
    setSession({
      title: item.title,
      subjectId: item.subjectId,
      questions: item.questions,
      totalSeconds: item.durationSeconds,
      unseenCount,
      isStructuredSet: true,
      isFullPaper: false,
    });
    setCurrentIdx(0);
    setPaletteSectionIdx(0);
    setAnswers({});
    setSecondsLeft(item.durationSeconds);
  };

  const startPaper2FullPaper = (paper: Paper2FullPaperItem) => {
    if (paper.questions.length === 0) return;
    const unseenCount = paper.questions.filter((q) => (seenCounts.get(q.id) || 0) === 0).length;
    setSession({
      title: paper.title,
      subjectId: paper.subjectId,
      questions: paper.questions,
      totalSeconds: paper.durationSeconds,
      unseenCount,
      isStructuredSet: true,
      isFullPaper: paper.questions.length === 150,
      sections: getPaper2SectionsForStream(paper.stream),
    });
    setCurrentIdx(0);
    setPaletteSectionIdx(0);
    setAnswers({});
    setSecondsLeft(paper.durationSeconds);
  };

  const handleSubmitTest = async () => {
    if (!session || submitting) return;
    setSubmitting(true);
    setSubmitError('');

    let score = 0;
    const answerRecords: string[] = [];

    for (const q of session.questions) {
      const chosen = answers[q.id] ?? -1;
      if (chosen === q.correctIndex) score += 1;
      answerRecords.push(`${q.id}:${chosen}:${q.correctIndex}`);
    }

    const total = session.questions.length;
    const percentage = Math.round((score / total) * 100);
    const durationSeconds = Math.max(1, session.totalSeconds - secondsLeft);
    const attemptId = `att_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const safeName = (user.name || '').trim().slice(0, 80);
    const rawTitle = session.title;

    const attemptPayload: TestAttempt = {
      id: attemptId,
      userId: user.uid,
      userName: safeName.length >= 2 ? safeName : 'विद्यार्थी',
      testTitle: rawTitle.slice(0, 140),
      level: user.level,
      subjectId: session.subjectId.slice(0, 40),
      score,
      total,
      percentage,
      durationSeconds,
      answerRecords: answerRecords.slice(0, 150),
    };

    try {
      if (user.isOfflineLocal) {
        saveOfflineAttempt(attemptPayload);
        setSession(null);
        onAttemptSaved(attemptPayload);
        return;
      }

      await setDoc(doc(db, 'testAttempts', attemptId), {
        ...attemptPayload,
        createdAt: serverTimestamp(),
      });
      setSession(null);
      onAttemptSaved(attemptPayload);
    } catch {
      // Offline/network fallback so test score is always saved
      saveOfflineAttempt(attemptPayload);
      setSession(null);
      onAttemptSaved(attemptPayload);
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    if (!session) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          void handleSubmitTest();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  const formatTimer = (secs: number) => {
    if (secs >= 3600) {
      const hrs = Math.floor(secs / 3600);
      const mins = Math.floor((secs % 3600) / 60);
      const rem = secs % 60;
      return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
    }
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  // ==================== ACTIVE TEST RUNNER ====================
  if (session) {
    const activeQ = session.questions[currentIdx];
    if (!activeQ) return null;
    const answeredCount = Object.keys(answers).length;
    const qDiffText =
      activeQ.difficulty === 'easy'
        ? 'सोपे'
        : activeQ.difficulty === 'medium'
        ? 'मध्यम'
        : 'कठीण';

    const fullPaperSections = session.sections || PAPER1_SECTIONS;
    const activeSectionMeta = session.isFullPaper
      ? fullPaperSections.find((s) => currentIdx >= s.startIdx && currentIdx < s.endIdx) || null
      : null;

    const paletteSliceStart = session.isFullPaper ? paletteSectionIdx * 30 : 0;
    const paletteSliceEnd = session.isFullPaper
      ? Math.min(session.questions.length, paletteSliceStart + 30)
      : session.questions.length;
    const paletteSectionMeta = session.isFullPaper
      ? fullPaperSections.find(
          (s) => paletteSliceStart >= s.startIdx && paletteSliceStart < s.endIdx
        ) || null
      : null;

    return (
      <div className="space-y-5 pb-10">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900">{session.title}</h1>
            <p className="text-xs text-slate-500 tabular-nums mt-0.5">
              सोडवलेले: {answeredCount} / {session.questions.length}
              {session.isFullPaper && activeSectionMeta
                ? ` · ${activeSectionMeta.label}`
                : ` · नवीन प्रश्न: ${session.unseenCount}`}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div
              className={`px-3.5 py-2 rounded-xl border text-sm font-mono font-semibold flex items-center gap-2 tabular-nums ${
                secondsLeft <= 120
                  ? 'border-red-300 bg-red-50 text-red-700'
                  : 'border-slate-200 bg-slate-50 text-slate-800'
              }`}
            >
              <Clock className="w-4 h-4" />
              <span>{formatTimer(secondsLeft)}</span>
            </div>

            <button
              type="button"
              onClick={handleSubmitTest}
              disabled={submitting}
              className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 transition-colors inline-flex items-center gap-2 min-h-[44px] disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? 'सबमिट होत आहे...' : 'चाचणी सबमिट करा'}</span>
            </button>
          </div>
        </div>

        {submitError && (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-sm text-red-800 font-medium">
            {submitError}
          </div>
        )}

        {/* Section Jump Bar for Full 150-Question Paper */}
        {session.isFullPaper && (
          <div className="bg-white border border-slate-200 rounded-2xl p-2 flex flex-wrap gap-1.5">
            {fullPaperSections.map((sec) => {
              const secQs = session.questions.slice(sec.startIdx, sec.endIdx);
              const secAnswered = secQs.filter((q) => answers[q.id] !== undefined).length;
              const isCurrentSec = currentIdx >= sec.startIdx && currentIdx < sec.endIdx;
              return (
                <button
                  key={`${sec.subjectId}_${sec.startIdx}`}
                  type="button"
                  onClick={() => {
                    setCurrentIdx(sec.startIdx);
                    setPaletteSectionIdx(Math.floor(sec.startIdx / 30));
                  }}
                  className={`flex-1 min-w-[140px] px-3 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center justify-between gap-2 min-h-[40px] ${
                    isCurrentSec
                      ? 'bg-indigo-700 text-white'
                      : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="truncate">{sec.shortLabel}</span>
                  <span
                    className={`tabular-nums ${
                      isCurrentSec ? 'text-indigo-100' : 'text-slate-500'
                    }`}
                  >
                    {secAnswered}/{sec.questionCount}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-500 tabular-nums border-b border-slate-100 pb-3">
              <span>
                प्रश्न {currentIdx + 1} / {session.questions.length} · पातळी: {qDiffText}
              </span>
              <span>{activeQ.chapterTitle}</span>
            </div>

            {activeQ.passage && (
              <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 sm:p-5 space-y-2 max-h-64 overflow-y-auto">
                <p className="text-xs font-bold text-amber-900">
                  {activeQ.passageTitle || 'संदर्भ उतारा / कविता'}
                </p>
                <p className="text-sm sm:text-base text-slate-800 leading-relaxed whitespace-pre-line">
                  {activeQ.passage}
                </p>
              </div>
            )}

            <h2 className="text-lg sm:text-xl font-bold text-slate-900 leading-relaxed">
              {activeQ.questionText}
            </h2>

            <div className="space-y-2.5">
              {activeQ.options.map((opt, idx) => {
                const isSelected = answers[activeQ.id] === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() =>
                      setAnswers((prev) => ({ ...prev, [activeQ.id]: idx }))
                    }
                    className={`w-full p-3.5 sm:p-4 rounded-xl border text-left transition-colors flex items-center justify-between gap-3 min-h-[52px] ${
                      isSelected
                        ? 'border-indigo-700 bg-indigo-50 text-indigo-950'
                        : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 ${
                          isSelected
                            ? 'bg-indigo-700 text-white'
                            : 'bg-slate-100 text-slate-800'
                        }`}
                      >
                        {OPTION_LABELS[idx]}
                      </span>
                      <span className="text-sm sm:text-base font-medium">{opt}</span>
                    </div>
                    {isSelected && <CheckCircle2 className="w-5 h-5 text-indigo-700 shrink-0" />}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 min-h-[44px]"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>मागील</span>
              </button>

              {currentIdx < session.questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentIdx((i) => i + 1)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-700 text-white text-sm font-semibold hover:bg-indigo-800 min-h-[44px]"
                >
                  <span>पुढील प्रश्न</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSubmitTest}
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 min-h-[44px]"
                >
                  <Send className="w-4 h-4" />
                  <span>चाचणी पूर्ण करा</span>
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 h-fit">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">प्रश्न पॅलेट</h3>
              {session.isFullPaper && (
                <span className="text-xs font-semibold text-indigo-700 tabular-nums">
                  {paletteSectionMeta?.shortLabel || ''} ({paletteSliceStart + 1}–{paletteSliceEnd})
                </span>
              )}
            </div>

            {session.isFullPaper && (
              <div className="grid grid-cols-5 gap-1 bg-slate-100 p-1 rounded-xl">
                {[0, 1, 2, 3, 4].map((chunkIdx) => {
                  const startNum = chunkIdx * 30 + 1;
                  const endNum = (chunkIdx + 1) * 30;
                  return (
                    <button
                      key={chunkIdx}
                      type="button"
                      onClick={() => setPaletteSectionIdx(chunkIdx)}
                      className={`py-1.5 rounded-lg text-[11px] font-semibold transition-colors tabular-nums ${
                        paletteSectionIdx === chunkIdx
                          ? 'bg-white text-indigo-800 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {startNum}–{endNum}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-5 gap-2">
              {session.questions
                .slice(paletteSliceStart, paletteSliceEnd)
                .map((q, localIdx) => {
                  const globalIdx = paletteSliceStart + localIdx;
                  const answered = answers[q.id] !== undefined;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setCurrentIdx(globalIdx)}
                      className={`h-10 rounded-xl text-xs font-bold tabular-nums transition-colors ${
                        globalIdx === currentIdx
                          ? 'bg-indigo-700 text-white'
                          : answered
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {globalIdx + 1}
                    </button>
                  );
                })}
            </div>
            <div className="text-xs text-slate-500 space-y-1 pt-2 border-t border-slate-100">
              <p>निळा: सध्याचा प्रश्न</p>
              <p>हिरवा: उत्तर निवडलेले</p>
              <p>राखाडी: शिल्लक प्रश्न</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!session && loadingQuestions) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-2">
        <BookOpen className="w-8 h-8 text-indigo-600 mx-auto animate-pulse" />
        <h2 className="text-lg font-bold text-slate-900">
          मॉक टेस्ट व प्रश्नपत्रिका संच लोड होत आहेत...
        </h2>
        <p className="text-sm text-slate-600">कृपया काही क्षण प्रतीक्षा करा.</p>
      </div>
    );
  }

  // ==================== PAPER I CATALOG VIEW (LEVEL === 'primary') ====================
  if (user.level === 'primary' && paper1Catalog) {
    const totalCompletedSets =
      paper1Catalog.fullPapers.filter((p) => attemptStatsByTitle.has(p.title)).length +
      PAPER1_SECTIONS.reduce(
        (acc, sec) =>
          acc +
          paper1Catalog.subjectTests[sec.subjectId].filter((t) =>
            attemptStatsByTitle.has(t.title)
          ).length,
        0
      );

    const activeSubjectTests = paper1Catalog.subjectTests[selectedPaper1Subject] || [];

    return (
      <div className="space-y-6 pb-8">
        {/* Paper I Overview Header */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                महा-TET पेपर १ · सराव परीक्षा व प्रश्नपत्रिका केंद्र
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                २०२५ पेपर १ पॅटर्ननुसार सर्व ५ विषयांच्या प्रत्येकी २० टेस्ट (३० प्रश्न) व १० संपूर्ण १५०-गुणांच्या प्रश्नपत्रिका तुमच्या लॉगिनमध्ये उपलब्ध आहेत.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2.5 shrink-0">
              <div className="border border-slate-200 bg-slate-50 rounded-xl px-3.5 py-2.5 text-center">
                <p className="text-[11px] font-semibold text-slate-500">विषयनिहाय टेस्ट</p>
                <p className="text-lg font-bold text-slate-900 tabular-nums mt-0.5">१०० संच</p>
              </div>
              <div className="border border-slate-200 bg-slate-50 rounded-xl px-3.5 py-2.5 text-center">
                <p className="text-[11px] font-semibold text-slate-500">संपूर्ण पेपर</p>
                <p className="text-lg font-bold text-indigo-700 tabular-nums mt-0.5">१० संच</p>
              </div>
              <div className="border border-slate-200 bg-slate-50 rounded-xl px-3.5 py-2.5 text-center">
                <p className="text-[11px] font-semibold text-slate-500">सोडवलेले</p>
                <p className="text-lg font-bold text-emerald-700 tabular-nums mt-0.5">
                  {totalCompletedSets}/110
                </p>
              </div>
            </div>
          </div>

          {/* Hub Switcher */}
          <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setPaper1Tab('full_papers')}
              className={`flex-1 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 min-h-[44px] whitespace-nowrap ${
                paper1Tab === 'full_papers'
                  ? 'bg-indigo-700 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <FileText className="w-4 h-4 shrink-0" />
              <span>संपूर्ण प्रश्नपत्रिका (१० संच · १५० गुण)</span>
            </button>
            <button
              type="button"
              onClick={() => setPaper1Tab('subject_tests')}
              className={`flex-1 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 min-h-[44px] whitespace-nowrap ${
                paper1Tab === 'subject_tests'
                  ? 'bg-indigo-700 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <BookOpen className="w-4 h-4 shrink-0" />
              <span>विषयनिहाय २० टेस्ट (प्रत्येकी ३० प्रश्न)</span>
            </button>
          </div>
        </div>

        {/* Tab 1: 10 Full 150-Mark Question Papers */}
        {paper1Tab === 'full_papers' && (
          <div className="space-y-4">
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs sm:text-sm font-semibold text-slate-800">
                पेपर १ रचना (१५० गुण / १५० मिनिटे):
              </p>
              <div className="flex flex-wrap gap-2 text-xs font-medium text-slate-700 tabular-nums">
                <span className="bg-white border border-slate-200 rounded-lg px-2.5 py-1">
                  १–३० मराठी
                </span>
                <span className="bg-white border border-slate-200 rounded-lg px-2.5 py-1">
                  ३१–६० इंग्रजी
                </span>
                <span className="bg-white border border-slate-200 rounded-lg px-2.5 py-1">
                  ६१–९० बालमानसशास्त्र
                </span>
                <span className="bg-white border border-slate-200 rounded-lg px-2.5 py-1">
                  ९१–१२० गणित
                </span>
                <span className="bg-white border border-slate-200 rounded-lg px-2.5 py-1">
                  १२१–१५० परिसर अभ्यास
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {paper1Catalog.fullPapers.map((paper) => {
                const stat = attemptStatsByTitle.get(paper.title);
                const locked = !isPaidUser;
                return (
                  <div
                    key={paper.paperNo}
                    className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-indigo-700">
                          {paper.badgeText}
                        </span>
                        {locked ? (
                          <span className="text-xs font-bold text-amber-700 inline-flex items-center gap-1">
                            <Lock className="w-3.5 h-3.5" />
                            <span>PAID</span>
                          </span>
                        ) : (
                          stat && (
                            <span className="text-xs font-bold text-emerald-700 tabular-nums">
                              सर्वोत्तम: {stat.bestScore}/{stat.total} ({stat.bestPct}%)
                            </span>
                          )
                        )}
                      </div>
                      <h2 className="text-lg font-bold text-slate-900">{paper.title}</h2>
                      <p className="text-xs text-slate-600 tabular-nums">{paper.subtitle}</p>
                    </div>

                    {locked ? (
                      <button
                        type="button"
                        onClick={onOpenUpgrade}
                        className="w-full py-2.5 px-4 bg-amber-50 border border-amber-400 text-amber-900 text-sm font-semibold rounded-xl hover:bg-amber-100 transition-colors inline-flex items-center justify-center gap-2 min-h-[44px]"
                      >
                        <Lock className="w-4 h-4" />
                        <span>₹४९९ Activation Key ने अनलॉक करा</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startPaper1FullPaper(paper)}
                        className="w-full py-2.5 px-4 bg-indigo-700 text-white text-sm font-semibold rounded-xl hover:bg-indigo-800 transition-colors inline-flex items-center justify-center gap-2 min-h-[44px]"
                      >
                        <Play className="w-4 h-4" />
                        <span>{stat ? 'पुन्हा सोडवा' : 'प्रश्नपत्रिका सोडवा'}</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab 2: 20 Subject-Wise Tests per Subject (30 Qs each) */}
        {paper1Tab === 'subject_tests' && (
          <div className="space-y-5">
            <div className="bg-white border border-slate-200 rounded-2xl p-3 flex flex-wrap gap-2">
              {PAPER1_SECTIONS.map((sec) => {
                const tests = paper1Catalog.subjectTests[sec.subjectId];
                const solvedCount = tests.filter((t) =>
                  attemptStatsByTitle.has(t.title)
                ).length;
                const active = selectedPaper1Subject === sec.subjectId;
                return (
                  <button
                    key={sec.subjectId}
                    type="button"
                    onClick={() => setSelectedPaper1Subject(sec.subjectId)}
                    className={`flex-1 min-w-[140px] px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors flex items-center justify-between gap-2 min-h-[44px] ${
                      active
                        ? 'bg-indigo-700 text-white'
                        : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200'
                    }`}
                  >
                    <span className="truncate">{sec.shortLabel}</span>
                    <span
                      className={`text-xs tabular-nums ${
                        active ? 'text-indigo-100' : 'text-slate-500'
                      }`}
                    >
                      {solvedCount}/20
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {activeSubjectTests.map((t) => {
                const stat = attemptStatsByTitle.get(t.title);
                const isFreeSample = t.subjectId === 'cdp' && t.testNo === 1;
                const locked = !isPaidUser && !isFreeSample;
                return (
                  <div
                    key={`${t.subjectId}_${t.testNo}`}
                    className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-indigo-700 tabular-nums">
                          टेस्ट {t.testNo}
                        </span>
                        {locked ? (
                          <span className="text-xs font-bold text-amber-700 inline-flex items-center gap-1">
                            <Lock className="w-3 h-3" />
                            <span>PAID</span>
                          </span>
                        ) : stat ? (
                          <span className="text-xs font-bold text-emerald-700 tabular-nums">
                            {stat.bestScore}/30 ({stat.bestPct}%)
                          </span>
                        ) : (
                          <span className="text-xs font-medium text-slate-400 tabular-nums">
                            {isFreeSample && !isPaidUser ? 'मोफत नमुना' : '३० मिनिटे'}
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 leading-snug">
                        {t.title}
                      </h3>
                      <p className="text-xs text-slate-500 tabular-nums">{t.subtitle}</p>
                    </div>

                    {locked ? (
                      <button
                        type="button"
                        onClick={onOpenUpgrade}
                        className="w-full py-2 px-3 text-xs font-semibold rounded-xl bg-amber-50 border border-amber-300 text-amber-900 hover:bg-amber-100 transition-colors min-h-[44px] inline-flex items-center justify-center gap-1.5"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>PAID ने अनलॉक करा</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startPaper1SubjectTest(t)}
                        className={`w-full py-2 px-3 text-sm font-semibold rounded-xl transition-colors min-h-[44px] inline-flex items-center justify-center gap-1.5 ${
                          stat
                            ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200'
                            : 'bg-indigo-50 text-indigo-800 hover:bg-indigo-100'
                        }`}
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>{stat ? 'पुन्हा सोडवा' : 'टेस्ट सुरू करा'}</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== PAPER II CATALOG, PATTERN & ANSWER KEY VIEW (LEVEL === 'secondary') ====================
  if (user.level === 'secondary' && paper2Catalog) {
    const streamSubjects: { id: Paper2SubjectId; label: string }[] =
      paper2Stream === 'social_science'
        ? [
            { id: 'social_science', label: 'सामाजिक शास्त्रे' },
            { id: 'marathi', label: 'मराठी' },
            { id: 'english', label: 'इंग्रजी' },
            { id: 'cdp', label: 'बालमानसशास्त्र' },
          ]
        : [
            { id: 'maths_p2', label: 'गणित (पेपर २)' },
            { id: 'science', label: 'सामान्य विज्ञान' },
            { id: 'marathi', label: 'मराठी' },
            { id: 'english', label: 'इंग्रजी' },
            { id: 'cdp', label: 'बालमानसशास्त्र' },
          ];

    const streamSections = getPaper2SectionsForStream(paper2Stream);
    const activeFullPapers = paper2Catalog.fullPapers[paper2Stream];
    const activeSubjectTests = paper2Catalog.subjectTests[selectedPaper2Subject] || [];

    const totalSolvedPaper2 =
      paper2Catalog.fullPapers.science_math.filter((p) => attemptStatsByTitle.has(p.title)).length +
      paper2Catalog.fullPapers.social_science.filter((p) => attemptStatsByTitle.has(p.title)).length +
      (Object.keys(paper2Catalog.subjectTests) as Paper2SubjectId[]).reduce(
        (acc, subId) =>
          acc +
          paper2Catalog.subjectTests[subId].filter((t) => attemptStatsByTitle.has(t.title)).length,
        0
      );

    return (
      <div className="space-y-6 pb-8">
        {/* Paper II Header */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                महा-TET पेपर २ (६ ते ८ वी) · चाचण्या, अभ्यास पॅटर्न व उत्तरसूची
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                गणित, सामान्य विज्ञान व सामाजिक शास्त्रे (इतिहास, भूगोल, नागरिकशास्त्र) यांचे ६ ते ८ वी अभ्यास पॅटर्ननुसार पूर्ण संच, विषयनिहाय चाचण्या व प्रत्येक प्रश्नाची स्पष्टीकरणासह उत्तरसूची.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5 shrink-0">
              <div className="border border-slate-200 bg-slate-50 rounded-xl px-3.5 py-2.5 text-center">
                <p className="text-[11px] font-semibold text-slate-500">विषय चाचण्या</p>
                <p className="text-lg font-bold text-slate-900 tabular-nums mt-0.5">६० संच</p>
              </div>
              <div className="border border-slate-200 bg-slate-50 rounded-xl px-3.5 py-2.5 text-center">
                <p className="text-[11px] font-semibold text-slate-500">संपूर्ण पेपर</p>
                <p className="text-lg font-bold text-indigo-700 tabular-nums mt-0.5">१० संच</p>
              </div>
              <div className="border border-slate-200 bg-slate-50 rounded-xl px-3.5 py-2.5 text-center">
                <p className="text-[11px] font-semibold text-slate-500">सोडवलेले</p>
                <p className="text-lg font-bold text-emerald-700 tabular-nums mt-0.5">
                  {totalSolvedPaper2}/70
                </p>
              </div>
            </div>
          </div>

          {/* Stream Switcher: Maths & Science vs Social Sciences */}
          <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-xs font-bold text-slate-700">अभ्यास गट निवडा (पेपर २):</span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setPaper2Stream('science_math');
                  if (selectedPaper2Subject === 'social_science') {
                    setSelectedPaper2Subject('maths_p2');
                  }
                }}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors min-h-[40px] ${
                  paper2Stream === 'science_math'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                गणित व विज्ञान गट (Maths & Science)
              </button>
              <button
                type="button"
                onClick={() => {
                  setPaper2Stream('social_science');
                  if (
                    selectedPaper2Subject === 'maths_p2' ||
                    selectedPaper2Subject === 'science'
                  ) {
                    setSelectedPaper2Subject('social_science');
                  }
                }}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors min-h-[40px] ${
                  paper2Stream === 'social_science'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                सामाजिक शास्त्रे गट (Social Sciences)
              </button>
            </div>
          </div>

          {/* 3-Tab Hub Switcher */}
          <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setPaper2Tab('full_papers')}
              className={`flex-1 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 min-h-[44px] whitespace-nowrap ${
                paper2Tab === 'full_papers'
                  ? 'bg-indigo-700 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <FileText className="w-4 h-4 shrink-0" />
              <span>संपूर्ण प्रश्नपत्रिका (५ संच · १५० गुण)</span>
            </button>
            <button
              type="button"
              onClick={() => setPaper2Tab('subject_tests')}
              className={`flex-1 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 min-h-[44px] whitespace-nowrap ${
                paper2Tab === 'subject_tests'
                  ? 'bg-indigo-700 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <BookOpen className="w-4 h-4 shrink-0" />
              <span>विषयनिहाय १० चाचण्या (प्रत्येकी ३० प्रश्न)</span>
            </button>
            <button
              type="button"
              onClick={() => setPaper2Tab('pattern')}
              className={`flex-1 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 min-h-[44px] whitespace-nowrap ${
                paper2Tab === 'pattern'
                  ? 'bg-indigo-700 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <GraduationCap className="w-4 h-4 shrink-0" />
              <span>अभ्यास पॅटर्न (६ ते ८ वी)</span>
            </button>
          </div>
        </div>

        {/* Tab 1: Full 150-Mark Question Papers */}
        {paper2Tab === 'full_papers' && (
          <div className="space-y-4">
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs sm:text-sm font-semibold text-slate-800">
                {paper2Stream === 'social_science'
                  ? 'पेपर २ (सामाजिक शास्त्रे गट) रचना — १५० गुण / १५० मिनिटे:'
                  : 'पेपर २ (गणित व विज्ञान गट) रचना — १५० गुण / १५० मिनिटे:'}
              </p>
              <div className="flex flex-wrap gap-2 text-xs font-medium text-slate-700 tabular-nums">
                {streamSections.map((sec) => (
                  <span
                    key={`${sec.subjectId}_${sec.startIdx}`}
                    className="bg-white border border-slate-200 rounded-lg px-2.5 py-1"
                  >
                    {sec.startIdx + 1}–{sec.endIdx} {sec.shortLabel} ({sec.questionCount})
                  </span>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {activeFullPapers.map((paper) => {
                const stat = attemptStatsByTitle.get(paper.title);
                const locked = !isPaidUser;
                return (
                  <div
                    key={paper.subjectId}
                    className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-indigo-700">
                          {paper.badgeText}
                        </span>
                        {locked ? (
                          <span className="text-xs font-bold text-amber-700 inline-flex items-center gap-1">
                            <Lock className="w-3.5 h-3.5" />
                            <span>PAID</span>
                          </span>
                        ) : (
                          stat && (
                            <span className="text-xs font-bold text-emerald-700 tabular-nums">
                              सर्वोत्तम: {stat.bestScore}/{stat.total} ({stat.bestPct}%)
                            </span>
                          )
                        )}
                      </div>
                      <h2 className="text-lg font-bold text-slate-900">{paper.title}</h2>
                      <p className="text-xs text-slate-600 tabular-nums">{paper.subtitle}</p>
                    </div>

                    {locked ? (
                      <button
                        type="button"
                        onClick={onOpenUpgrade}
                        className="w-full py-2.5 px-4 bg-amber-50 border border-amber-400 text-amber-900 text-sm font-semibold rounded-xl hover:bg-amber-100 transition-colors inline-flex items-center justify-center gap-2 min-h-[44px]"
                      >
                        <Lock className="w-4 h-4 shrink-0" />
                        <span>₹४९९ Activation Key ने अनलॉक करा</span>
                      </button>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => startPaper2FullPaper(paper)}
                          className="py-2.5 px-4 bg-indigo-700 text-white text-sm font-semibold rounded-xl hover:bg-indigo-800 transition-colors inline-flex items-center justify-center gap-2 min-h-[44px]"
                        >
                          <Play className="w-4 h-4 shrink-0" />
                          <span>{stat ? 'पुन्हा सोडवा' : 'प्रश्नपत्रिका सोडवा'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setAnswerKeyTarget({
                              title: paper.title,
                              subtitle: paper.subtitle,
                              questions: paper.questions,
                              sections: streamSections,
                              onStartTest: () => startPaper2FullPaper(paper),
                            })
                          }
                          className="py-2.5 px-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold rounded-xl hover:bg-emerald-100 transition-colors inline-flex items-center justify-center gap-2 min-h-[44px]"
                        >
                          <KeyRound className="w-4 h-4 shrink-0" />
                          <span>उत्तरसूची पहा</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab 2: 10 Subject-Wise Tests per Subject (30 Qs each) with Answer Keys */}
        {paper2Tab === 'subject_tests' && (
          <div className="space-y-5">
            <div className="bg-white border border-slate-200 rounded-2xl p-3 flex flex-wrap gap-2">
              {streamSubjects.map((sub) => {
                const tests = paper2Catalog.subjectTests[sub.id] || [];
                const solvedCount = tests.filter((t) =>
                  attemptStatsByTitle.has(t.title)
                ).length;
                const active = selectedPaper2Subject === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setSelectedPaper2Subject(sub.id)}
                    className={`flex-1 min-w-[140px] px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors flex items-center justify-between gap-2 min-h-[44px] ${
                      active
                        ? 'bg-indigo-700 text-white'
                        : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200'
                    }`}
                  >
                    <span className="truncate">{sub.label}</span>
                    <span
                      className={`text-xs tabular-nums ${
                        active ? 'text-indigo-100' : 'text-slate-500'
                      }`}
                    >
                      {solvedCount}/10
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {activeSubjectTests.map((t) => {
                const stat = attemptStatsByTitle.get(t.title);
                const isFreeSample = t.subjectId === 'cdp' && t.testNo === 1;
                const locked = !isPaidUser && !isFreeSample;
                return (
                  <div
                    key={`${t.subjectId}_${t.testNo}`}
                    className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col justify-between gap-3.5"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-indigo-700 tabular-nums">
                          चाचणी {t.testNo}
                        </span>
                        {locked ? (
                          <span className="text-xs font-bold text-amber-700 inline-flex items-center gap-1">
                            <Lock className="w-3 h-3" />
                            <span>PAID</span>
                          </span>
                        ) : stat ? (
                          <span className="text-xs font-bold text-emerald-700 tabular-nums">
                            {stat.bestScore}/30 ({stat.bestPct}%)
                          </span>
                        ) : (
                          <span className="text-xs font-medium text-slate-400 tabular-nums">
                            {isFreeSample && !isPaidUser
                              ? 'मोफत नमुना · ३० प्रश्न'
                              : '३० प्रश्न · ३० मिनिटे'}
                          </span>
                        )}
                      </div>
                      <h3 className="text-base font-bold text-slate-900 leading-snug">
                        {t.title}
                      </h3>
                      <p className="text-xs text-slate-500 tabular-nums">{t.subtitle}</p>
                    </div>

                    {locked ? (
                      <button
                        type="button"
                        onClick={onOpenUpgrade}
                        className="w-full py-2 px-3 bg-amber-50 border border-amber-300 text-amber-900 hover:bg-amber-100 text-xs sm:text-sm font-semibold rounded-xl transition-colors min-h-[44px] inline-flex items-center justify-center gap-1.5"
                      >
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                        <span>PAID ने अनलॉक करा</span>
                      </button>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => startPaper2SubjectTest(t)}
                          className={`py-2 px-3 text-xs sm:text-sm font-semibold rounded-xl transition-colors min-h-[44px] inline-flex items-center justify-center gap-1.5 ${
                            stat
                              ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200'
                              : 'bg-indigo-700 text-white hover:bg-indigo-800'
                          }`}
                        >
                          <Play className="w-3.5 h-3.5 shrink-0" />
                          <span>{stat ? 'पुन्हा सोडवा' : 'सोडवा'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setAnswerKeyTarget({
                              title: t.title,
                              subtitle: t.subtitle,
                              questions: t.questions,
                              onStartTest: () => startPaper2SubjectTest(t),
                            })
                          }
                          className="py-2 px-3 bg-slate-50 border border-slate-200 text-slate-800 hover:bg-slate-100 text-xs sm:text-sm font-semibold rounded-xl transition-colors min-h-[44px] inline-flex items-center justify-center gap-1.5"
                        >
                          <KeyRound className="w-3.5 h-3.5 shrink-0 text-emerald-700" />
                          <span>उत्तरसूची</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab 3: Paper 2 Study & Exam Pattern (Class 6-8) */}
        {paper2Tab === 'pattern' && (
          <div className="space-y-5">
            {/* Overview Metrics */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">
                    {PAPER2_PATTERN_BLUEPRINT.examTitle}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                    {PAPER2_PATTERN_BLUEPRINT.overview.syllabusBase}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                  <p className="text-xs font-medium text-slate-500">एकूण प्रश्न व गुण</p>
                  <p className="text-lg font-bold text-slate-900 mt-1 tabular-nums">
                    {PAPER2_PATTERN_BLUEPRINT.overview.totalQuestions} प्रश्न · {PAPER2_PATTERN_BLUEPRINT.overview.totalMarks} गुण
                  </p>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                  <p className="text-xs font-medium text-slate-500">परीक्षेचा कालावधी</p>
                  <p className="text-lg font-bold text-slate-900 mt-1 tabular-nums">
                    {PAPER2_PATTERN_BLUEPRINT.overview.durationMinutes} मिनिटे (२.५ तास)
                  </p>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                  <p className="text-xs font-medium text-slate-500">पात्रता गुण (Qualifying)</p>
                  <p className="text-sm font-bold text-emerald-700 mt-1 tabular-nums">
                    खुला: {PAPER2_PATTERN_BLUEPRINT.overview.qualifyingOpen}
                  </p>
                  <p className="text-xs font-semibold text-slate-600 tabular-nums">
                    राखीव: {PAPER2_PATTERN_BLUEPRINT.overview.qualifyingReserved}
                  </p>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                  <p className="text-xs font-medium text-slate-500">नकारात्मक गुणपद्धती</p>
                  <p className="text-lg font-bold text-indigo-700 mt-1">
                    {PAPER2_PATTERN_BLUEPRINT.overview.negativeMarking}
                  </p>
                </div>
              </div>
            </div>

            {/* Stream Comparison Tables */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {PAPER2_PATTERN_BLUEPRINT.streams.map((st) => (
                <div
                  key={st.stream}
                  className={`bg-white border rounded-2xl p-5 space-y-3 ${
                    paper2Stream === st.stream
                      ? 'border-indigo-400 ring-1 ring-indigo-100'
                      : 'border-slate-200'
                  }`}
                >
                  <div className="space-y-0.5">
                    <h3 className="text-base font-bold text-slate-900">{st.title}</h3>
                    <p className="text-xs text-slate-500">{st.subtitle}</p>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs sm:text-sm border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500">
                          <th className="py-2 pr-2 font-semibold">विभाग / विषय</th>
                          <th className="py-2 px-2 font-semibold text-center">प्रश्न / गुण</th>
                          <th className="py-2 pl-2 font-semibold">आशय व अध्यापन रचना</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {st.sections.map((sec) => (
                          <tr key={sec.name} className="text-slate-800">
                            <td className="py-2 pr-2 font-medium">{sec.name}</td>
                            <td className="py-2 px-2 text-center font-bold tabular-nums">
                              {sec.questions}
                            </td>
                            <td className="py-2 pl-2 text-xs text-slate-600">{sec.split}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>

            {/* Detailed Subject Topic Weightage */}
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-slate-900">
                गणित, विज्ञान व सामाजिक शास्त्रे — प्रकरणनिहाय अभ्यास पॅटर्न (६ ते ८ वी)
              </h2>
              <div className="space-y-4">
                {PAPER2_PATTERN_BLUEPRINT.subjectPatterns.map((subPat) => (
                  <div
                    key={subPat.subjectId}
                    className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                      <div>
                        <h3 className="text-base sm:text-lg font-bold text-slate-900">
                          {subPat.name}
                        </h3>
                        <p className="text-xs text-slate-600 mt-0.5">{subPat.referenceLevel}</p>
                      </div>
                      <div className="text-right">
                        <span className="inline-block bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-bold px-3 py-1.5 rounded-lg tabular-nums">
                          {subPat.questions} प्रश्न · {subPat.marks} गुण
                        </span>
                        <p className="text-[11px] text-slate-500 mt-1">{subPat.pedagogySplit}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {subPat.topics.map((tp) => (
                        <div
                          key={tp.topic}
                          className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-bold text-slate-900">{tp.topic}</p>
                            <span className="text-xs font-bold text-indigo-700 tabular-nums shrink-0">
                              {tp.weightage}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 leading-relaxed">{tp.keyFocus}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Study Strategy Tips & Quick Launch */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="flex items-center gap-2 text-slate-900 font-bold text-base">
                <Target className="w-5 h-5 text-indigo-700" />
                <span>पेपर २ यशासाठी महत्त्वाच्या सराव सूचना</span>
              </div>
              <ul className="space-y-2 text-xs sm:text-sm text-slate-700 list-disc pl-5">
                {PAPER2_PATTERN_BLUEPRINT.studyTips.map((tip, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {tip}
                  </li>
                ))}
              </ul>
              <div className="pt-2 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (activeFullPapers[0]) startPaper2FullPaper(activeFullPapers[0]);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-indigo-700 text-white text-sm font-semibold hover:bg-indigo-800 inline-flex items-center gap-2 min-h-[44px]"
                >
                  <Play className="w-4 h-4" />
                  <span>मॉडेल प्रश्नपत्रिका १ सोडवा</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaper2Tab('subject_tests')}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-800 text-sm font-semibold hover:bg-slate-200 inline-flex items-center gap-2 min-h-[44px]"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>विषयनिहाय चाचण्या पहा</span>
                </button>
              </div>
            </div>
          </div>
        )}

        <Paper2AnswerKeyModal
          isOpen={Boolean(answerKeyTarget)}
          title={answerKeyTarget?.title || ''}
          subtitle={answerKeyTarget?.subtitle || ''}
          questions={answerKeyTarget?.questions || []}
          sections={answerKeyTarget?.sections}
          onClose={() => setAnswerKeyTarget(null)}
          onStartTest={answerKeyTarget?.onStartTest}
        />
      </div>
    );
  }

  return null;
};
