import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ClipboardList,
  Grid,
  List,
  XCircle,
} from 'lucide-react';
import { PAPER1_SECTIONS } from '../data/paper1TestCatalog';
import {
  getPaper2SectionsBySubjectId,
  PaperSectionMeta,
} from '../data/paper2TestCatalog';
import { MCQQuestion, TestAttempt } from '../types';

interface ResultsViewProps {
  attempts: TestAttempt[];
  questions: MCQQuestion[];
  onStartMockTest: () => void;
}

const OPTION_LABELS = ['अ', 'ब', 'क', 'ड'];

export const ResultsView: React.FC<ResultsViewProps> = ({
  attempts,
  questions,
  onStartMockTest,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(
    attempts.length > 0 ? attempts[0].id : null
  );
  const [sectionFilter, setSectionFilter] = useState<number | 'all'>('all');
  const [detailMode, setDetailMode] = useState<'detailed' | 'omr'>('detailed');

  const avgPct =
    attempts.length > 0
      ? Math.round(attempts.reduce((sum, a) => sum + a.percentage, 0) / attempts.length)
      : 0;
  const bestPct =
    attempts.length > 0 ? Math.max(...attempts.map((a) => a.percentage)) : 0;
  const passCount = attempts.filter((a) => a.percentage >= 60).length;

  const questionLookup = new Map(questions.map((q) => [q.id, q]));

  const formatDuration = (secs: number) => {
    const hrs = Math.floor(secs / 3600);
    const mins = Math.floor((secs % 3600) / 60);
    const rem = secs % 60;
    if (hrs > 0) {
      return `${hrs} ता. ${mins} मि. ${rem} से.`;
    }
    return `${mins} मि. ${rem} से.`;
  };

  const resolveSectionsForAttempt = (att: TestAttempt): PaperSectionMeta[] => {
    if (att.subjectId.startsWith('p2_full_') || att.level === 'secondary') {
      return getPaper2SectionsBySubjectId(att.subjectId);
    }
    return PAPER1_SECTIONS;
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
        <h1 className="text-2xl font-bold text-slate-900">माझे निकाल व प्रगती विश्लेषण</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          तुम्ही दिलेल्या सर्व मॉक टेस्ट्सचे गुण, टक्केवारी आणि संक्षिप्त/सविस्तर उत्तरसूची विश्लेषण
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs font-medium text-slate-500">एकूण मॉक टेस्ट्स</p>
          <p className="text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">{attempts.length}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs font-medium text-slate-500">सरासरी गुण (%)</p>
          <p className="text-2xl font-bold text-indigo-700 mt-1.5 tabular-nums">{avgPct}%</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs font-medium text-slate-500">सर्वोत्तम टक्केवारी</p>
          <p className="text-2xl font-bold text-emerald-700 mt-1.5 tabular-nums">{bestPct}%</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs font-medium text-slate-500">पात्र चाचण्या (६०%+)</p>
          <p className="text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">{passCount}</p>
        </div>
      </div>

      {attempts.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-700 flex items-center justify-center mx-auto">
            <ClipboardList className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">अद्याप कोणतीही मॉक टेस्ट दिलेली नाही</h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            तुमची पहिली सराव मॉक टेस्ट पूर्ण केल्यावर तुमचा निकाल आणि सविस्तर उत्तरतालिका येथे दिसेल.
          </p>
          <button
            type="button"
            onClick={onStartMockTest}
            className="px-5 py-2.5 bg-indigo-700 text-white rounded-xl text-sm font-semibold hover:bg-indigo-800 min-h-[44px]"
          >
            मॉक टेस्ट द्या
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {attempts.map((att) => {
            const isExpanded = expandedId === att.id;
            const passed = att.percentage >= 60;
            const isFullPaper150 = att.total === 150 && att.answerRecords.length === 150;
            const activeSections = isFullPaper150 ? resolveSectionsForAttempt(att) : [];

            const sectionScores = isFullPaper150
              ? activeSections.map((sec) => {
                  const slice = att.answerRecords.slice(sec.startIdx, sec.endIdx);
                  let secRight = 0;
                  for (const rec of slice) {
                    const [, chosenStr, correctStr] = rec.split(':');
                    if (Number(chosenStr) === Number(correctStr)) secRight += 1;
                  }
                  return { ...sec, right: secRight };
                })
              : [];

            const selectedSec =
              isFullPaper150 && sectionFilter !== 'all'
                ? activeSections[sectionFilter] || null
                : null;
            const activeRangeStart = selectedSec ? selectedSec.startIdx : 0;
            const activeRangeEnd = selectedSec ? selectedSec.endIdx : att.answerRecords.length;

            const visibleRecords = att.answerRecords
              .slice(activeRangeStart, activeRangeEnd)
              .map((rec, localIdx) => ({
                rec,
                globalIndex: activeRangeStart + localIdx,
              }));

            return (
              <div
                key={att.id}
                className="bg-white border border-slate-200 rounded-2xl overflow-hidden"
              >
                <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h2 className="text-lg font-bold text-slate-900">{att.testTitle}</h2>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {formatDuration(att.durationSeconds)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        गुण: {att.score} / {att.total} ({att.percentage}%)
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`inline-flex items-center gap-1 font-bold ${
                          passed ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        <Award className="w-3.5 h-3.5" />
                        {passed ? 'पात्र (६०%+)' : 'अधिक सराव आवश्यक'}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setExpandedId(isExpanded ? null : att.id);
                      setSectionFilter('all');
                      setDetailMode('detailed');
                    }}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-800 hover:bg-slate-50 min-h-[44px] shrink-0"
                  >
                    <span>{isExpanded ? 'तपशील लपवा' : 'उत्तरे व उत्तरसूची पहा'}</span>
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {isExpanded && (
                  <div className="border-t border-slate-200 bg-slate-50 p-4 sm:p-5 space-y-4">
                    {/* View Switcher: Detailed Breakdown vs Compact OMR Answer Key */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setDetailMode('detailed')}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 min-h-[36px] ${
                            detailMode === 'detailed'
                              ? 'bg-slate-900 text-white'
                              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <List className="w-3.5 h-3.5" />
                          <span>सविस्तर विश्लेषण</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDetailMode('omr')}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 min-h-[36px] ${
                            detailMode === 'omr'
                              ? 'bg-slate-900 text-white'
                              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <Grid className="w-3.5 h-3.5" />
                          <span>संक्षिप्त उत्तरसूची तक्ता (OMR)</span>
                        </button>
                      </div>
                    </div>

                    {/* Section Breakdown & Filter for 150-Question Paper */}
                    {isFullPaper150 && (
                      <div className="space-y-3">
                        <div
                          className={`grid grid-cols-2 gap-2.5 ${
                            sectionScores.length === 4 ? 'sm:grid-cols-4' : 'sm:grid-cols-5'
                          }`}
                        >
                          {sectionScores.map((sec) => (
                            <div
                              key={`${sec.subjectId}_${sec.startIdx}`}
                              className="bg-white border border-slate-200 rounded-xl p-3"
                            >
                              <p className="text-[11px] font-semibold text-slate-500 truncate">
                                {sec.shortLabel}
                              </p>
                              <p className="text-base font-bold text-slate-900 mt-0.5 tabular-nums">
                                {sec.right} / {sec.questionCount}
                              </p>
                            </div>
                          ))}
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSectionFilter('all')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors min-h-[36px] ${
                              sectionFilter === 'all'
                                ? 'bg-indigo-700 text-white'
                                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            सर्व १५० प्रश्न
                          </button>
                          {activeSections.map((sec, sIdx) => (
                            <button
                              key={`${sec.subjectId}_${sec.startIdx}`}
                              type="button"
                              onClick={() => setSectionFilter(sIdx)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors min-h-[36px] tabular-nums ${
                                sectionFilter === sIdx
                                  ? 'bg-indigo-700 text-white'
                                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              {sec.shortLabel} ({sec.startIdx + 1}–{sec.endIdx})
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {detailMode === 'omr' ? (
                      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2">
                        {visibleRecords.map(({ rec, globalIndex }) => {
                          const [qId, chosenStr, correctStr] = rec.split(':');
                          const chosen = Number(chosenStr);
                          const correct = Number(correctStr);
                          const isRight = chosen === correct;
                          const chosenChar = chosen >= 0 ? OPTION_LABELS[chosen] || '-' : '–';
                          const correctChar = OPTION_LABELS[correct] || '-';
                          return (
                            <div
                              key={`${att.id}_omr_${qId}_${globalIndex}`}
                              className={`px-2.5 py-2 rounded-lg border text-xs font-semibold tabular-nums flex items-center justify-between gap-1.5 ${
                                isRight
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                                  : chosen < 0
                                  ? 'bg-slate-50 border-slate-200 text-slate-700'
                                  : 'bg-red-50 border-red-200 text-red-900'
                              }`}
                            >
                              <span>प्र. {globalIndex + 1}</span>
                              <span>
                                {chosenChar} → <strong className="text-emerald-800">{correctChar}</strong>
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {visibleRecords.map(({ rec, globalIndex }) => {
                          const [qId, chosenStr, correctStr] = rec.split(':');
                          const chosen = Number(chosenStr);
                          const correct = Number(correctStr);
                          const q = questionLookup.get(qId);
                          const isRight = chosen === correct;

                          return (
                            <div
                              key={`${att.id}_${qId}_${globalIndex}`}
                              className="bg-white border border-slate-200 rounded-xl p-4 space-y-2"
                            >
                              <div className="flex items-start justify-between gap-3">
                                <p className="text-sm font-bold text-slate-900">
                                  {globalIndex + 1}. {q ? q.questionText : `प्रश्न आयडी: ${qId}`}
                                </p>
                                {isRight ? (
                                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 shrink-0">
                                    <CheckCircle2 className="w-4 h-4" />
                                    <span>बरोबर</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-xs font-bold text-red-700 shrink-0">
                                    <XCircle className="w-4 h-4" />
                                    <span>चूक</span>
                                  </span>
                                )}
                              </div>

                              {q && (
                                <div className="text-xs text-slate-600 space-y-1">
                                  <p>
                                    तुमचे उत्तर:{' '}
                                    <span className="font-semibold text-slate-900">
                                      {chosen >= 0 && q.options[chosen]
                                        ? `${OPTION_LABELS[chosen]}) ${q.options[chosen]}`
                                        : 'उत्तर दिले नाही'}
                                    </span>
                                  </p>
                                  <p>
                                    बरोबर उत्तर:{' '}
                                    <span className="font-semibold text-emerald-700">
                                      {OPTION_LABELS[correct]}) {q.options[correct]}
                                    </span>
                                  </p>
                                  {q.explanation && (
                                    <p className="text-slate-600 pt-1">
                                      स्पष्टीकरण: {q.explanation}
                                    </p>
                                  )}
                                  {q.passage && (
                                    <details className="pt-1.5">
                                      <summary className="cursor-pointer text-indigo-700 font-semibold hover:underline">
                                        {q.passageTitle || 'संदर्भ उतारा / कविता पहा'}
                                      </summary>
                                      <p className="mt-2 p-3 rounded-lg bg-amber-50/70 border border-amber-200 text-slate-800 leading-relaxed whitespace-pre-line">
                                        {q.passage}
                                      </p>
                                    </details>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
