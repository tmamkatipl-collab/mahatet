import React from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Crown,
  Lock,
  TrendingUp,
} from 'lucide-react';
import {
  getLevelLabel,
  getStreamLabel,
  getSubjectsForUser,
  isSubjectUnlocked,
} from '../data/curriculum';
import { STARTER_QUESTION_COUNTS } from '../data/questionCounts';
import { formatMarathiDate, getActiveLicense } from '../lib/activationKey';
import { MCQQuestion, StudyProgress, SubjectId, TestAttempt, UserProfile } from '../types';

interface StudentDashboardProps {
  user: UserProfile;
  questions: MCQQuestion[];
  progressMap: Record<string, StudyProgress>;
  attempts: TestAttempt[];
  onSelectSubject: (subjectId: SubjectId) => void;
  onGoToMockTest: () => void;
  onOpenUpgrade: () => void;
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  user,
  questions,
  progressMap,
  attempts,
  onSelectSubject,
  onGoToMockTest,
  onOpenUpgrade,
}) => {
  const mySubjects = getSubjectsForUser(user.level, user.stream);

  const totalSolved = Object.values(progressMap).reduce((sum, p) => sum + p.solvedCount, 0);
  const totalCorrect = Object.values(progressMap).reduce((sum, p) => sum + p.correctCount, 0);
  const accuracy = totalSolved > 0 ? Math.round((totalCorrect / totalSolved) * 100) : 0;

  const licenseStatus = getActiveLicense(user.deviceCode);

  return (
    <div className="space-y-6 pb-8">
      {/* Hero Summary Banner */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-5">
        <div className="space-y-1.5">
          <p className="text-xs sm:text-sm font-semibold text-indigo-700">
            {getLevelLabel(user.level)}
            {user.level === 'secondary' ? ` · ${getStreamLabel(user.stream)}` : ''}
            {' · '}
            {user.plan === 'paid'
              ? licenseStatus.isActive && licenseStatus.expiresAt
                ? `PAID सक्रिय (${licenseStatus.daysRemaining} दिवस शिल्लक · ${formatMarathiDate(licenseStatus.expiresAt)} पर्यंत)`
                : 'PAID PLAN (सर्व विषय उपलब्ध)'
              : licenseStatus.isExpired
              ? 'मुदत संपली — नूतनीकरण आवश्यक'
              : 'FREE PLAN (१ विषय · १ चॅप्टर)'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            नमस्कार, {user.name}
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            नोंदणीवेळी तुम्ही निवडलेल्या गटानुसार खालील {mySubjects.length} विषय ऑफलाईन अभ्यासासाठी तयार आहेत.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {user.plan === 'free' && (
            <button
              type="button"
              onClick={onOpenUpgrade}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 text-white text-sm font-semibold hover:bg-amber-700 transition-colors min-h-[44px] whitespace-nowrap"
            >
              <Crown className="w-4 h-4" />
              <span>{licenseStatus.isExpired ? 'पुन्हा सक्रिय करा (₹४९९)' : '४ महिने अनलॉक (₹४९९)'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onGoToMockTest}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-700 text-white text-sm font-semibold hover:bg-indigo-800 transition-colors min-h-[44px] whitespace-nowrap"
          >
            <ClipboardCheck className="w-4 h-4" />
            <span>मॉक टेस्ट द्या</span>
          </button>
        </div>
      </section>

      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>निवडलेले विषय</span>
            <BookOpen className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
            {mySubjects.length}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            {user.plan === 'paid' ? 'सर्व अनलॉक' : '१ चॅप्टर मोफत'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>सोडवलेले MCQ</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">{totalSolved}</p>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            बरोबर उत्तरे: {totalCorrect}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>अचूकता दर</span>
            <TrendingUp className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">{accuracy}%</p>
          <p className="text-xs text-slate-500 mt-0.5">सराव प्रश्नांनुसार</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>मॉक टेस्ट्स</span>
            <ClipboardCheck className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
            {attempts.length}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">पूर्ण केलेल्या चाचण्या</p>
        </div>
      </section>

      {/* Selected Subjects Grid */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">तुमचे अभ्यास विषय</h2>
            <p className="text-sm text-slate-600">
              सविस्तर अभ्यास नोट्स, प्रकरणनिहाय प्रश्न व स्पष्टीकरणासाठी विषय निवडा
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {mySubjects.map((subject) => {
            const subjectQuestions = questions.filter((q) => q.subjectId === subject.id);
            const adminQuestionsCount = subjectQuestions.filter((q) => q.source === 'admin').length;
            const prog = progressMap[subject.id];
            const solved = prog?.solvedCount || 0;
            const totalQ = Math.max(
              subjectQuestions.length,
              (STARTER_QUESTION_COUNTS[subject.id] || 0) + adminQuestionsCount
            );
            const pct = totalQ > 0 ? Math.min(100, Math.round((solved / totalQ) * 100)) : 0;
            const unlocked = isSubjectUnlocked(user.plan, subject.id);

            return (
              <div
                key={subject.id}
                className={`bg-white border rounded-2xl p-5 flex flex-col justify-between gap-4 transition-colors ${
                  unlocked ? 'border-slate-200 hover:border-indigo-300' : 'border-slate-200 bg-slate-50/70'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-lg font-bold text-slate-900 leading-snug">
                      {subject.name}
                    </h3>
                    {!unlocked && (
                      <Lock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" aria-label="लॉक" />
                    )}
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">{subject.description}</p>

                  <p className="text-xs text-slate-500 tabular-nums">
                    {subject.chapters.length} प्रकरणे · {totalQ} प्रश्न
                    {' · '}
                    {unlocked
                      ? user.plan === 'free'
                        ? 'प्रकरण १ मोफत'
                        : 'पूर्ण प्रवेश'
                      : 'PAID PLAN आवश्यक'}
                  </p>
                </div>

                <div className="space-y-3 pt-1">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums">
                      <span>अभ्यास प्रगती</span>
                      <span>
                        {solved} / {totalQ}
                      </span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          unlocked ? 'bg-indigo-600' : 'bg-slate-300'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {unlocked ? (
                    <button
                      type="button"
                      onClick={() => onSelectSubject(subject.id)}
                      className="w-full py-2.5 px-4 bg-indigo-700 text-white text-sm font-semibold rounded-xl hover:bg-indigo-800 transition-colors flex items-center justify-center gap-2 min-h-[44px]"
                    >
                      <span>अभ्यास सुरू करा</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onOpenUpgrade}
                      className="w-full py-2.5 px-4 bg-white border border-amber-500 text-amber-800 text-sm font-semibold rounded-xl hover:bg-amber-50 transition-colors flex items-center justify-center gap-2 min-h-[44px]"
                    >
                      <Crown className="w-4 h-4" />
                      <span>PAID PLAN ने अनलॉक करा</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
