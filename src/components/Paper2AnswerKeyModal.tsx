import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Grid,
  Play,
  Search,
  X,
} from 'lucide-react';
import { PaperSectionMeta } from '../data/paper2TestCatalog';
import { MCQQuestion } from '../types';

interface Paper2AnswerKeyModalProps {
  isOpen: boolean;
  title: string;
  subtitle: string;
  questions: MCQQuestion[];
  sections?: PaperSectionMeta[];
  onClose: () => void;
  onStartTest?: () => void;
}

const OPTION_LABELS = ['अ', 'ब', 'क', 'ड'];

export const Paper2AnswerKeyModal: React.FC<Paper2AnswerKeyModalProps> = ({
  isOpen,
  title,
  subtitle,
  questions,
  sections,
  onClose,
  onStartTest,
}) => {
  const [viewMode, setViewMode] = useState<'omr' | 'detailed'>('omr');
  const [selectedSectionIdx, setSelectedSectionIdx] = useState<number | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [jumpTargetIdx, setJumpTargetIdx] = useState<number | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setViewMode('omr');
    setSelectedSectionIdx('all');
    setSearchQuery('');
    setJumpTargetIdx(null);
  }, [isOpen, title]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (viewMode === 'detailed' && jumpTargetIdx !== null) {
      const el = document.getElementById(`ak_q_${jumpTargetIdx}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      setJumpTargetIdx(null);
    }
  }, [viewMode, jumpTargetIdx]);

  const effectiveSections = useMemo<PaperSectionMeta[]>(() => {
    if (sections && sections.length > 0) return sections;
    return [
      {
        subjectId: 'all',
        label: 'सर्व प्रश्न',
        shortLabel: 'सर्व प्रश्न',
        startIdx: 0,
        endIdx: questions.length,
        questionCount: questions.length,
      },
    ];
  }, [sections, questions.length]);

  const filteredQuestions = useMemo(() => {
    const activeSec =
      selectedSectionIdx === 'all' ? null : effectiveSections[selectedSectionIdx] || null;
    const start = activeSec ? activeSec.startIdx : 0;
    const end = activeSec ? Math.min(questions.length, activeSec.endIdx) : questions.length;
    const trimmed = searchQuery.trim().toLowerCase();

    const list: { q: MCQQuestion; globalIdx: number }[] = [];
    for (let i = start; i < end; i++) {
      const q = questions[i];
      if (!q) continue;
      if (trimmed) {
        const numMatch = String(i + 1) === trimmed;
        const textMatch =
          q.questionText.toLowerCase().includes(trimmed) ||
          q.explanation.toLowerCase().includes(trimmed) ||
          q.chapterTitle.toLowerCase().includes(trimmed) ||
          q.options.some((o) => o.toLowerCase().includes(trimmed));
        if (!numMatch && !textMatch) continue;
      }
      list.push({ q, globalIdx: i });
    }
    return list;
  }, [effectiveSections, questions, searchQuery, selectedSectionIdx]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[1px] flex items-center justify-center p-2 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={`${title} उत्तरसूची`}
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-5xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-wrap items-start justify-between gap-3 bg-white">
          <div className="space-y-1 min-w-0">
            <p className="text-xs font-bold text-emerald-700">अधिकृत उत्तरसूची व सविस्तर स्पष्टीकरण</p>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug">
              {title}
            </h2>
            <p className="text-xs text-slate-500 tabular-nums">{subtitle}</p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onStartTest && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onStartTest();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-700 text-white text-xs sm:text-sm font-semibold hover:bg-indigo-800 min-h-[40px]"
              >
                <Play className="w-3.5 h-3.5" />
                <span>चाचणी सोडवा</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900 min-h-[40px] min-w-[40px] flex items-center justify-center"
              aria-label="बंद करा"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="px-4 sm:px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode('omr')}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors inline-flex items-center gap-2 min-h-[40px] ${
                viewMode === 'omr'
                  ? 'bg-indigo-700 text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Grid className="w-4 h-4" />
              <span>संक्षिप्त उत्तरसूची (OMR तक्ता)</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('detailed')}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors inline-flex items-center gap-2 min-h-[40px] ${
                viewMode === 'detailed'
                  ? 'bg-indigo-700 text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span>सविस्तर उत्तर व स्पष्टीकरण</span>
            </button>
          </div>

          {viewMode === 'detailed' && (
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="प्रश्न क्र. किंवा शब्द शोधा..."
                className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-indigo-600 min-h-[40px]"
              />
            </div>
          )}
        </div>

        {/* Section Filter Bar for Multi-Section Papers */}
        {effectiveSections.length > 1 && (
          <div className="px-4 sm:px-5 py-2.5 bg-white border-b border-slate-200 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedSectionIdx('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors min-h-[34px] tabular-nums ${
                selectedSectionIdx === 'all'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              सर्व ({questions.length})
            </button>
            {effectiveSections.map((sec, sIdx) => (
              <button
                key={`${sec.subjectId}_${sIdx}`}
                type="button"
                onClick={() => setSelectedSectionIdx(sIdx)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors min-h-[34px] tabular-nums ${
                  selectedSectionIdx === sIdx
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {sec.shortLabel} ({sec.startIdx + 1}–{sec.endIdx})
              </button>
            ))}
          </div>
        )}

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-slate-50 space-y-5">
          {viewMode === 'omr' ? (
            <>
              <p className="text-xs text-slate-600">
                कोणत्याही प्रश्न क्रमांकावर क्लिक करून त्याचे सविस्तर स्पष्टीकरण थेट पाहू शकता.
              </p>

              {(selectedSectionIdx === 'all'
                ? effectiveSections
                : [effectiveSections[selectedSectionIdx]].filter(Boolean)
              ).map((sec) => {
                const slice = questions.slice(sec.startIdx, sec.endIdx);
                return (
                  <div
                    key={`${sec.subjectId}_${sec.startIdx}`}
                    className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                      <h3 className="text-sm font-bold text-slate-900">{sec.label}</h3>
                      <span className="text-xs font-semibold text-slate-500 tabular-nums">
                        प्र. {sec.startIdx + 1} ते {sec.endIdx} ({slice.length} प्रश्न)
                      </span>
                    </div>

                    <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2">
                      {slice.map((q, localIdx) => {
                        const globalIdx = sec.startIdx + localIdx;
                        const label = OPTION_LABELS[q.correctIndex] || '-';
                        return (
                          <button
                            key={q.id}
                            type="button"
                            onClick={() => {
                              setSelectedSectionIdx('all');
                              setSearchQuery('');
                              setJumpTargetIdx(globalIdx);
                              setViewMode('detailed');
                            }}
                            className="px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:border-indigo-400 hover:bg-indigo-50 transition-colors flex items-center justify-between gap-2 text-xs font-semibold tabular-nums"
                            title={`${globalIdx + 1}. बरोबर उत्तर: ${label}) ${q.options[q.correctIndex] || ''}`}
                          >
                            <span className="text-slate-600">प्र. {globalIdx + 1}</span>
                            <span className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold flex items-center justify-center shrink-0">
                              {label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </>
          ) : filteredQuestions.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center">
              <p className="text-sm font-semibold text-slate-700">
                शोधलेल्या शब्दाशी जुळणारा प्रश्न आढळला नाही.
              </p>
            </div>
          ) : (
            <div className="space-y-3.5">
              {filteredQuestions.map(({ q, globalIdx }) => {
                const diffText =
                  q.difficulty === 'easy'
                    ? 'सोपे'
                    : q.difficulty === 'medium'
                    ? 'मध्यम'
                    : 'कठीण';
                return (
                  <div
                    key={q.id}
                    id={`ak_q_${globalIdx}`}
                    className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-bold text-indigo-700 tabular-nums">
                        प्रश्न {globalIdx + 1} · {diffText}
                      </span>
                      <span className="truncate max-w-full">{q.chapterTitle}</span>
                    </div>

                    {q.passage && (
                      <details className="bg-amber-50/70 border border-amber-200 rounded-xl p-3">
                        <summary className="cursor-pointer text-xs font-bold text-amber-900">
                          {q.passageTitle || 'संदर्भ उतारा / कविता पहा'}
                        </summary>
                        <p className="mt-2 text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                          {q.passage}
                        </p>
                      </details>
                    )}

                    <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-relaxed">
                      {q.questionText}
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt, idx) => {
                        const isCorrect = idx === q.correctIndex;
                        return (
                          <div
                            key={idx}
                            className={`px-3 py-2.5 rounded-xl border text-xs sm:text-sm flex items-center justify-between gap-2 ${
                              isCorrect
                                ? 'border-emerald-500 bg-emerald-50 text-emerald-950 font-semibold'
                                : 'border-slate-200 bg-slate-50/60 text-slate-700'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 ${
                                  isCorrect
                                    ? 'bg-emerald-700 text-white'
                                    : 'bg-white border border-slate-200 text-slate-700'
                                }`}
                              >
                                {OPTION_LABELS[idx]}
                              </span>
                              <span className="break-words">{opt}</span>
                            </div>
                            {isCorrect && (
                              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {q.explanation && (
                      <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs sm:text-sm text-slate-700 leading-relaxed">
                        <span className="font-bold text-slate-900">स्पष्टीकरण: </span>
                        {q.explanation}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
