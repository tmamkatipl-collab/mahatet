import React, { useMemo, useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Crown,
  FileText,
  HelpCircle,
  Lightbulb,
  Lock,
  Search,
  XCircle,
} from 'lucide-react';
import { getSubjectById, isChapterUnlocked } from '../data/curriculum';
import { getChapterStudyNote } from '../data/marathiStudyNotes';
import { db } from '../lib/firebase';
import { saveOfflineSubjectProgress } from '../lib/offlineStorage';
import { MCQQuestion, StudyProgress, SubjectId, UserProfile } from '../types';

interface StudyWorkspaceProps {
  user: UserProfile;
  subjectId: SubjectId;
  questions: MCQQuestion[];
  loadingQuestions?: boolean;
  progress?: StudyProgress;
  onProgressUpdated: (updated: StudyProgress) => void;
  onBackToDashboard: () => void;
  onOpenUpgrade: () => void;
}

const OPTION_LABELS = ['अ', 'ब', 'क', 'ड'];
const NAV_WINDOW_SIZE = 20;
const INITIAL_TABLE_ROWS = 30;

export const StudyWorkspace: React.FC<StudyWorkspaceProps> = ({
  user,
  subjectId,
  questions,
  loadingQuestions = false,
  progress,
  onProgressUpdated,
  onBackToDashboard,
  onOpenUpgrade,
}) => {
  const subject = getSubjectById(subjectId);
  const [selectedChapterNo, setSelectedChapterNo] = useState<number>(1);
  const [studyMode, setStudyMode] = useState<'notes' | 'practice'>(() =>
    getChapterStudyNote(subjectId, 1) ? 'notes' : 'practice'
  );
  const [notesQuery, setNotesQuery] = useState<string>('');
  const [expandedTables, setExpandedTables] = useState<Record<string, boolean>>({});
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | 'easy' | 'medium' | 'hard'>('all');
  const [currentIdx, setCurrentIdx] = useState<number>(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const chapterAllQuestions = useMemo(
    () =>
      questions.filter(
        (q) => q.subjectId === subjectId && q.chapterNo === selectedChapterNo
      ),
    [questions, subjectId, selectedChapterNo]
  );

  const chapterQuestions = useMemo(
    () =>
      chapterAllQuestions.filter((q) =>
        difficultyFilter === 'all' ? true : q.difficulty === difficultyFilter
      ),
    [chapterAllQuestions, difficultyFilter]
  );

  const chapterNote = useMemo(
    () => getChapterStudyNote(subjectId, selectedChapterNo),
    [subjectId, selectedChapterNo]
  );

  const filteredSections = useMemo(() => {
    if (!chapterNote) return [];
    const q = notesQuery.trim().toLowerCase();
    if (!q) return chapterNote.sections;

    return chapterNote.sections
      .map((sec) => {
        const titleMatches = sec.title.toLowerCase().includes(q);
        const points = titleMatches
          ? sec.points
          : sec.points.filter((p) => p.toLowerCase().includes(q));
        const tricks = titleMatches
          ? sec.tricks
          : sec.tricks?.filter((t) => t.toLowerCase().includes(q));
        const examples = titleMatches
          ? sec.examples
          : sec.examples?.filter((e) => e.toLowerCase().includes(q));
        const tables = sec.tables
          ?.map((tbl) => {
            if (titleMatches || (tbl.title || '').toLowerCase().includes(q)) {
              return tbl;
            }
            const matchingRows = tbl.rows.filter((row) =>
              row.some((cell) => cell.toLowerCase().includes(q))
            );
            return matchingRows.length > 0 ? { ...tbl, rows: matchingRows } : null;
          })
          .filter((tbl): tbl is NonNullable<typeof tbl> => tbl !== null);

        const hasMatch =
          titleMatches ||
          points.length > 0 ||
          (tricks && tricks.length > 0) ||
          (examples && examples.length > 0) ||
          (tables && tables.length > 0);

        if (!hasMatch) return null;
        return {
          ...sec,
          points,
          tricks,
          examples,
          tables,
        };
      })
      .filter((s): s is NonNullable<typeof s> => s !== null);
  }, [chapterNote, notesQuery]);

  if (!subject) {
    return null;
  }

  const chapterUnlocked = isChapterUnlocked(user.plan, subject.id, selectedChapterNo);
  const activeQuestion = chapterQuestions[currentIdx];
  const effectiveMode: 'notes' | 'practice' =
    chapterNote && studyMode === 'notes' ? 'notes' : 'practice';

  const totalWindows = Math.max(1, Math.ceil(chapterQuestions.length / NAV_WINDOW_SIZE));
  const currentWindow = Math.floor(currentIdx / NAV_WINDOW_SIZE);
  const windowStart = currentWindow * NAV_WINDOW_SIZE;
  const windowEnd = Math.min(chapterQuestions.length, windowStart + NAV_WINDOW_SIZE);
  const visibleWindowQuestions = chapterQuestions.slice(windowStart, windowEnd);

  const handleSelectChapter = (chapterNo: number) => {
    setSelectedChapterNo(chapterNo);
    setCurrentIdx(0);
    setNotesQuery('');
    setExpandedTables({});
    if (!getChapterStudyNote(subject.id, chapterNo)) {
      setStudyMode('practice');
    }
  };

  const toggleTableExpanded = (tableKey: string) => {
    setExpandedTables((prev) => ({ ...prev, [tableKey]: !prev[tableKey] }));
  };

  const handleAnswerOption = async (question: MCQQuestion, optionIdx: number) => {
    if (selectedAnswers[question.id] !== undefined) return;

    setSelectedAnswers((prev) => ({ ...prev, [question.id]: optionIdx }));

    const alreadyRecorded = progress?.lastStudiedIds?.includes(question.id);
    if (alreadyRecorded) return;

    const isCorrect = optionIdx === question.correctIndex;
    const prevSolved = progress?.solvedCount || 0;
    const prevCorrect = progress?.correctCount || 0;
    const prevStudied = progress?.lastStudiedIds || [];
    const prevCompleted = progress?.completedChapters || [];

    const nextStudied = [...prevStudied, question.id].slice(-200);
    const nextSolved = Math.min(5000, prevSolved + 1);
    const nextCorrect = Math.min(nextSolved, prevCorrect + (isCorrect ? 1 : 0));

    const chapterIds = chapterAllQuestions.map((q) => q.id);
    const allChapterDone =
      chapterIds.length > 0 && chapterIds.every((id) => nextStudied.includes(id));
    const nextCompleted =
      allChapterDone && !prevCompleted.includes(selectedChapterNo)
        ? [...prevCompleted, selectedChapterNo].slice(0, 30)
        : prevCompleted;

    const updatedPayload: StudyProgress = {
      userId: user.uid,
      subjectId: subject.id,
      solvedCount: nextSolved,
      correctCount: nextCorrect,
      completedChapters: nextCompleted,
      lastStudiedIds: nextStudied,
    };

    setSaving(true);
    setSaveError('');
    try {
      if (user.isOfflineLocal) {
        saveOfflineSubjectProgress(updatedPayload);
        onProgressUpdated(updatedPayload);
        return;
      }

      await setDoc(
        doc(db, 'studyProgress', user.uid, 'subjects', subject.id),
        {
          ...updatedPayload,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      onProgressUpdated(updatedPayload);
    } catch {
      // Offline/network fallback: persist locally so study progress is never lost
      saveOfflineSubjectProgress(updatedPayload);
      onProgressUpdated(updatedPayload);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToDashboard}
            className="w-11 h-11 rounded-xl border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-50 shrink-0"
            aria-label="मागे जा"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">{subject.name}</h1>
            <p className="text-xs text-slate-500 tabular-nums">
              अभ्यास पूर्ण: {progress?.solvedCount || 0} प्रश्न · बरोबर: {progress?.correctCount || 0}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {chapterNote && chapterUnlocked && (
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl shrink-0">
              <button
                type="button"
                onClick={() => setStudyMode('notes')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap min-h-[38px] ${
                  effectiveMode === 'notes'
                    ? 'bg-white text-indigo-800 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileText className="w-4 h-4" />
                <span>सविस्तर अभ्यास (नोट्स)</span>
              </button>
              <button
                type="button"
                onClick={() => setStudyMode('practice')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap min-h-[38px] ${
                  effectiveMode === 'practice'
                    ? 'bg-white text-indigo-800 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <HelpCircle className="w-4 h-4" />
                <span className="tabular-nums">प्रश्न सराव ({chapterAllQuestions.length})</span>
              </button>
            </div>
          )}

          {effectiveMode === 'practice' && chapterUnlocked && (
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl shrink-0">
              {(
                [
                  { id: 'all', label: 'सर्व' },
                  { id: 'easy', label: 'सोपे' },
                  { id: 'medium', label: 'मध्यम' },
                  { id: 'hard', label: 'कठीण' },
                ] as const
              ).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    setDifficultyFilter(d.id);
                    setCurrentIdx(0);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap min-h-[36px] ${
                    difficultyFilter === d.id
                      ? 'bg-white text-indigo-800 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Chapter Selector Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {subject.chapters.map((chap) => {
          const unlocked = isChapterUnlocked(user.plan, subject.id, chap.chapterNo);
          const isSelected = selectedChapterNo === chap.chapterNo;
          const isDone = progress?.completedChapters?.includes(chap.chapterNo);
          const count = questions.filter(
            (q) => q.subjectId === subject.id && q.chapterNo === chap.chapterNo
          ).length;
          const hasNote = Boolean(getChapterStudyNote(subject.id, chap.chapterNo));

          return (
            <button
              key={chap.chapterNo}
              type="button"
              onClick={() => handleSelectChapter(chap.chapterNo)}
              className={`p-4 rounded-2xl border text-left transition-colors flex flex-col justify-between gap-2 min-h-[92px] ${
                isSelected
                  ? 'border-indigo-700 bg-indigo-50/70'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-indigo-700 tabular-nums">
                  प्रकरण {chap.chapterNo} · {count} प्रश्न{hasNote ? ' · सविस्तर नोट्स' : ''}
                </span>
                {!unlocked ? (
                  <Lock className="w-4 h-4 text-amber-600 shrink-0" />
                ) : isDone ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : null}
              </div>
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-slate-900 leading-snug">{chap.title}</p>
                {chap.subtitle && (
                  <p className="text-xs text-slate-500 line-clamp-1">{chap.subtitle}</p>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Locked State, Detailed Notes View, or Active MCQ Runner */}
      {!chapterUnlocked ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">
            हे प्रकरण PAID PLAN मध्ये उपलब्ध आहे
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            FREE PLAN वर फक्त ‘बालमानसशास्त्र व अध्यापनशास्त्र’ विषयाचे प्रकरण १ मोफत अभ्यासासाठी उपलब्ध आहे. सर्व विषय व प्रकरणे पाहण्यासाठी PAID PLAN निवडा.
          </p>
          <button
            type="button"
            onClick={onOpenUpgrade}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-amber-600 text-white rounded-xl font-semibold text-sm hover:bg-amber-700 transition-colors min-h-[44px]"
          >
            <Crown className="w-4 h-4" />
            <span>PAID PLAN सक्रिय करा</span>
          </button>
        </div>
      ) : effectiveMode === 'notes' && chapterNote ? (
        <div className="space-y-5">
          {/* Chapter Notes Overview + Topic Index + Search */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-indigo-700 tabular-nums">
                  प्रकरण {chapterNote.chapterNo} · {chapterNote.sections.length} उपघटक · {chapterAllQuestions.length} सराव प्रश्न
                </p>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                  {chapterNote.title}
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed max-w-3xl">
                  {chapterNote.summary}
                </p>
              </div>

              <div className="relative w-full md:w-72 shrink-0">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={notesQuery}
                  onChange={(e) => setNotesQuery(e.target.value)}
                  placeholder="नोट्समध्ये शब्द किंवा नियम शोधा..."
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 focus:bg-white min-h-[44px]"
                />
              </div>
            </div>

            {chapterNote.sections.length > 1 && !notesQuery.trim() && (
              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
                {chapterNote.sections.map((sec, idx) => (
                  <a
                    key={idx}
                    href={`#note-section-${chapterNote.chapterNo}-${idx}`}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-indigo-50 text-xs font-semibold text-slate-700 hover:text-indigo-800 transition-colors"
                  >
                    {idx + 1}. {sec.title}
                  </a>
                ))}
              </div>
            )}
          </div>

          {/* Filtered Notes Sections */}
          {filteredSections.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-2">
              <Search className="w-8 h-8 text-slate-400 mx-auto" />
              <h3 className="text-base font-bold text-slate-900">
                ‘{notesQuery}’ साठी कोणतीही नोंद सापडली नाही
              </h3>
              <button
                type="button"
                onClick={() => setNotesQuery('')}
                className="text-sm font-semibold text-indigo-700 hover:underline"
              >
                सर्व नोट्स पुन्हा दाखवा
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {filteredSections.map((sec, secIdx) => (
                <section
                  key={`${sec.title}-${secIdx}`}
                  id={`note-section-${chapterNote.chapterNo}-${secIdx}`}
                  className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5"
                >
                  <div className="border-b border-slate-100 pb-3 flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-lg sm:text-xl font-bold text-slate-900">
                      {secIdx + 1}. {sec.title}
                    </h3>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {sec.points.length} मुद्दे
                      {sec.tables && sec.tables.length > 0
                        ? ` · ${sec.tables.reduce((acc, t) => acc + t.rows.length, 0)} तक्ता नोंदी`
                        : ''}
                    </span>
                  </div>

                  {/* Key Points */}
                  {sec.points.length > 0 && (
                    <ul className="space-y-2.5 text-sm sm:text-base text-slate-800 leading-relaxed">
                      {sec.points.map((pt, pIdx) => (
                        <li key={pIdx} className="flex items-start gap-2.5">
                          <span className="text-indigo-700 font-bold shrink-0 mt-0.5 tabular-nums">
                            {pIdx + 1}.
                          </span>
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {/* Tricks / Important Notes Callout */}
                  {sec.tricks && sec.tricks.length > 0 && (
                    <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 space-y-2">
                      <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                        <Lightbulb className="w-4 h-4 shrink-0" />
                        <span>परीक्षा ट्रीक्स व महत्त्वाच्या टिपा</span>
                      </div>
                      <ul className="space-y-1.5 text-sm text-amber-950 leading-relaxed">
                        {sec.tricks.map((tr, tIdx) => (
                          <li key={tIdx}>• {tr}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Examples Callout */}
                  {sec.examples && sec.examples.length > 0 && (
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
                      <p className="text-xs font-bold text-slate-700">महत्त्वाची उदाहरणे</p>
                      <ul className="space-y-1.5 text-sm text-slate-800 leading-relaxed">
                        {sec.examples.map((ex, eIdx) => (
                          <li key={eIdx}>• {ex}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Structured Tables */}
                  {sec.tables && sec.tables.length > 0 && (
                    <div className="space-y-4">
                      {sec.tables.map((tbl, tblIdx) => {
                        const tKey = `${chapterNote.chapterNo}-${secIdx}-${tblIdx}`;
                        const isSearching = Boolean(notesQuery.trim());
                        const isExpanded = isSearching || Boolean(expandedTables[tKey]);
                        const visibleRows = isExpanded
                          ? tbl.rows
                          : tbl.rows.slice(0, INITIAL_TABLE_ROWS);
                        const hasMore = !isSearching && tbl.rows.length > INITIAL_TABLE_ROWS;

                        return (
                          <div
                            key={tKey}
                            className="border border-slate-200 rounded-xl overflow-hidden"
                          >
                            {tbl.title && (
                              <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between gap-2">
                                <p className="text-xs sm:text-sm font-bold text-slate-800">
                                  {tbl.title}
                                </p>
                                <span className="text-xs text-slate-500 tabular-nums shrink-0">
                                  एकूण {tbl.rows.length} नोंदी
                                </span>
                              </div>
                            )}

                            <div className="overflow-x-auto">
                              <table className="w-full text-left border-collapse text-sm">
                                <thead>
                                  <tr className="bg-indigo-50/60 border-b border-slate-200 text-xs font-bold text-indigo-950">
                                    <th className="py-2.5 px-3 w-12 text-center tabular-nums">
                                      क्र.
                                    </th>
                                    {tbl.headers.map((h, hIdx) => (
                                      <th key={hIdx} className="py-2.5 px-3 whitespace-nowrap">
                                        {h}
                                      </th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-slate-800">
                                  {visibleRows.map((row, rIdx) => (
                                    <tr key={rIdx} className="hover:bg-slate-50/80">
                                      <td className="py-2.5 px-3 text-center text-xs text-slate-500 tabular-nums">
                                        {rIdx + 1}
                                      </td>
                                      {row.map((cell, cIdx) => (
                                        <td
                                          key={cIdx}
                                          className="py-2.5 px-3 leading-snug align-top"
                                        >
                                          {cell || '—'}
                                        </td>
                                      ))}
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>

                            {hasMore && (
                              <div className="bg-slate-50 border-t border-slate-200 px-4 py-2.5 flex items-center justify-between gap-3">
                                <span className="text-xs text-slate-600 tabular-nums">
                                  दाखवत आहे {visibleRows.length} / {tbl.rows.length}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => toggleTableExpanded(tKey)}
                                  className="px-3.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-indigo-800 hover:bg-indigo-50 transition-colors min-h-[36px]"
                                >
                                  {isExpanded
                                    ? 'कमी नोंदी दाखवा'
                                    : `सर्व ${tbl.rows.length} नोंदी पहा`}
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              ))}
            </div>
          )}

          {/* Bottom CTA to jump straight into chapter MCQs */}
          <div className="bg-indigo-50/70 border border-indigo-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-0.5">
              <p className="text-base font-bold text-slate-900">
                या प्रकरणाचा सराव सुरू करायचा का?
              </p>
              <p className="text-xs sm:text-sm text-slate-600 tabular-nums">
                प्रकरण {chapterNote.chapterNo} मधील {chapterAllQuestions.length} परीक्षाभिमुख बहुपर्यायी प्रश्न स्पष्टीकरणासह उपलब्ध आहेत.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setStudyMode('practice');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-700 text-white text-sm font-semibold hover:bg-indigo-800 transition-colors whitespace-nowrap min-h-[44px] shrink-0"
            >
              <span>सराव प्रश्न सोडवा</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : loadingQuestions && chapterQuestions.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-2">
          <BookOpen className="w-8 h-8 text-indigo-600 mx-auto animate-pulse" />
          <h2 className="text-lg font-bold text-slate-900">प्रकरणातील प्रश्न लोड होत आहेत...</h2>
          <p className="text-sm text-slate-600">कृपया काही क्षण प्रतीक्षा करा.</p>
        </div>
      ) : chapterQuestions.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-2">
          <BookOpen className="w-8 h-8 text-slate-400 mx-auto" />
          <h2 className="text-lg font-bold text-slate-900">या प्रकरणात अद्याप प्रश्न नाहीत</h2>
          <p className="text-sm text-slate-600">
            प्रशासनाकडून प्रश्न जोडल्यानंतर ते येथे दिसतील.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 space-y-6">
          {/* Question Navigator Strip (Paginated windows of 20 for large question banks) */}
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-bold text-slate-700 tabular-nums">
                प्रश्न {currentIdx + 1} / {chapterQuestions.length}
                {' · '}
                <span className="text-slate-500 font-medium">
                  {activeQuestion.difficulty === 'easy'
                    ? 'सोपे'
                    : activeQuestion.difficulty === 'medium'
                    ? 'मध्यम'
                    : 'कठीण'}
                </span>
              </p>

              {totalWindows > 1 && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={currentWindow === 0}
                    onClick={() =>
                      setCurrentIdx(Math.max(0, (currentWindow - 1) * NAV_WINDOW_SIZE))
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 min-h-[36px]"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>मागील २०</span>
                  </button>

                  <select
                    aria-label="प्रश्न संच निवडा"
                    value={currentWindow}
                    onChange={(e) => setCurrentIdx(Number(e.target.value) * NAV_WINDOW_SIZE)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 tabular-nums min-h-[36px]"
                  >
                    {Array.from({ length: totalWindows }).map((_, wIdx) => {
                      const s = wIdx * NAV_WINDOW_SIZE + 1;
                      const e = Math.min(chapterQuestions.length, (wIdx + 1) * NAV_WINDOW_SIZE);
                      return (
                        <option key={wIdx} value={wIdx}>
                          प्रश्न {s}–{e}
                        </option>
                      );
                    })}
                  </select>

                  <button
                    type="button"
                    disabled={currentWindow >= totalWindows - 1}
                    onClick={() =>
                      setCurrentIdx(
                        Math.min(
                          chapterQuestions.length - 1,
                          (currentWindow + 1) * NAV_WINDOW_SIZE
                        )
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 min-h-[36px]"
                  >
                    <span>पुढील २०</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {visibleWindowQuestions.map((q, offset) => {
                const idx = windowStart + offset;
                const chosen = selectedAnswers[q.id];
                const isCorrect = chosen === q.correctIndex;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIdx(idx)}
                    className={`w-9 h-9 rounded-lg text-xs font-bold tabular-nums transition-colors ${
                      idx === currentIdx
                        ? 'bg-indigo-700 text-white'
                        : chosen === undefined
                        ? 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        : isCorrect
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-red-100 text-red-800'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Question Body */}
          <div className="space-y-4">
            {activeQuestion.passage && (
              <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 sm:p-5 space-y-2 max-h-72 overflow-y-auto">
                <p className="text-xs font-bold text-amber-900">
                  {activeQuestion.passageTitle || 'संदर्भ उतारा / कविता'}
                </p>
                <p className="text-sm sm:text-base text-slate-800 leading-relaxed whitespace-pre-line">
                  {activeQuestion.passage}
                </p>
              </div>
            )}

            <h2 className="text-lg sm:text-xl font-bold text-slate-900 leading-relaxed">
              {activeQuestion.questionText}
            </h2>

            <div className="space-y-2.5">
              {activeQuestion.options.map((opt, idx) => {
                const chosen = selectedAnswers[activeQuestion.id];
                const answered = chosen !== undefined;
                const isThisSelected = chosen === idx;
                const isRightOption = idx === activeQuestion.correctIndex;

                let btnStyle =
                  'border-slate-200 bg-white text-slate-800 hover:border-indigo-400 hover:bg-indigo-50/40';
                if (answered) {
                  if (isRightOption) {
                    btnStyle = 'border-emerald-600 bg-emerald-50 text-emerald-950';
                  } else if (isThisSelected && !isRightOption) {
                    btnStyle = 'border-red-500 bg-red-50 text-red-950';
                  } else {
                    btnStyle = 'border-slate-200 bg-slate-50 text-slate-500';
                  }
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={answered}
                    onClick={() => handleAnswerOption(activeQuestion, idx)}
                    className={`w-full p-3.5 sm:p-4 rounded-xl border text-left transition-colors flex items-center justify-between gap-3 min-h-[52px] ${btnStyle}`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-7 h-7 rounded-lg bg-slate-100 text-slate-800 text-xs font-bold flex items-center justify-center shrink-0">
                        {OPTION_LABELS[idx]}
                      </span>
                      <span className="text-sm sm:text-base font-medium leading-snug">{opt}</span>
                    </div>

                    {answered && isRightOption && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 shrink-0">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>बरोबर</span>
                      </span>
                    )}
                    {answered && isThisSelected && !isRightOption && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-red-700 shrink-0">
                        <XCircle className="w-4 h-4" />
                        <span>चूक</span>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Explanation Box after answering */}
            {selectedAnswers[activeQuestion.id] !== undefined && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1.5">
                <p className="text-xs font-bold text-indigo-800">
                  स्पष्टीकरण {saving ? '· प्रगती जतन होत आहे...' : ''}
                </p>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {activeQuestion.explanation || 'योग्य उत्तर वर हिरव्या रंगात दर्शवले आहे.'}
                </p>
                {saveError && (
                  <p className="text-xs font-medium text-amber-700 pt-1">{saveError}</p>
                )}
              </div>
            )}
          </div>

          {/* Footer Navigation */}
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

            <button
              type="button"
              disabled={currentIdx === chapterQuestions.length - 1}
              onClick={() =>
                setCurrentIdx((i) => Math.min(chapterQuestions.length - 1, i + 1))
              }
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-700 text-white text-sm font-semibold hover:bg-indigo-800 disabled:opacity-40 min-h-[44px]"
            >
              <span>पुढील प्रश्न</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

