import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Crown,
  Download,
  Edit3,
  FileQuestion,
  FileSpreadsheet,
  Plus,
  Search,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { ActivationKeyGeneratorPanel } from './ActivationKeyGeneratorPanel';
import { getLevelLabel, getStreamLabel, SUBJECTS } from '../data/curriculum';
import {
  downloadSampleExcelTemplate,
  exportQuestionsToExcel,
  parseQuestionsFromExcel,
} from '../lib/excelQuestions';
import {
  buildNormalizedUserPayload,
  db,
  handleFirestoreError,
  isLegacyUserDoc,
  OperationType,
} from '../lib/firebase';
import {
  ApprovalStatus,
  MCQQuestion,
  PlanType,
  SubjectId,
  UserProfile,
} from '../types';

interface AdminDashboardProps {
  adminUser: UserProfile;
  allQuestions: MCQQuestion[];
  loadingQuestions?: boolean;
  onQuestionsChanged: () => void;
}

const OPTION_LABELS = ['अ', 'ब', 'क', 'ड'];
const QUESTIONS_PAGE_SIZE = 40;

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  adminUser,
  allQuestions,
  loadingQuestions = false,
  onQuestionsChanged,
}) => {
  const [tab, setTab] = useState<'users' | 'questions' | 'keys'>('keys');
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [attemptsCount, setAttemptsCount] = useState<number>(0);
  const [loadingUsers, setLoadingUsers] = useState<boolean>(false);
  const [usersLoadError, setUsersLoadError] = useState<string>('');
  const [userSearch, setUserSearch] = useState('');
  const [userFilter, setUserFilter] = useState<
    'all' | 'pending' | 'approved' | 'free' | 'paid'
  >('all');

  // MCQ Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [level, setLevel] = useState<'primary' | 'secondary' | 'both'>('both');
  const [subjectId, setSubjectId] = useState<SubjectId>('cdp');
  const [chapterNo, setChapterNo] = useState<number>(1);
  const [chapterTitle, setChapterTitle] = useState<string>(
    SUBJECTS[0].chapters[0].title
  );
  const [questionText, setQuestionText] = useState('');
  const [opt0, setOpt0] = useState('');
  const [opt1, setOpt1] = useState('');
  const [opt2, setOpt2] = useState('');
  const [opt3, setOpt3] = useState('');
  const [correctIndex, setCorrectIndex] = useState<0 | 1 | 2 | 3>(0);
  const [explanation, setExplanation] = useState('');
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('easy');
  const [savingQ, setSavingQ] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [subjectFilter, setSubjectFilter] = useState<'all' | SubjectId>('all');
  const [questionSearch, setQuestionSearch] = useState('');
  const [questionPage, setQuestionPage] = useState(1);

  // Excel import state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importingExcel, setImportingExcel] = useState(false);
  const [excelFeedback, setExcelFeedback] = useState<{
    ok?: string;
    errors?: string[];
  } | null>(null);

  const selectedSubjectObj = useMemo(
    () => SUBJECTS.find((s) => s.id === subjectId) || SUBJECTS[0],
    [subjectId]
  );

  const loadUsersAndStats = async () => {
    setLoadingUsers(true);
    setUsersLoadError('');
    try {
      const uSnap = await getDocs(query(collection(db, 'users'), limit(100)));
      const list: UserProfile[] = [];
      uSnap.forEach((d) => {
        const data = d.data() as UserProfile;
        list.push({ ...data, uid: data.uid || d.id });
      });
      list.sort((a, b) => {
        const aSec = (a.createdAt as { seconds?: number } | undefined)?.seconds || 0;
        const bSec = (b.createdAt as { seconds?: number } | undefined)?.seconds || 0;
        return bSec - aSec;
      });
      setUsersList(list);

      const aSnap = await getDocs(query(collection(db, 'testAttempts'), limit(100)));
      setAttemptsCount(aSnap.size);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.LIST, 'users');
      } catch (wrapped) {
        setUsersLoadError(
          wrapped instanceof Error
            ? 'वापरकर्ता माहिती लोड करताना अडचण आली. कृपया पुन्हा प्रयत्न करा.'
            : 'डेटा लोड करताना अडचण आली.'
        );
      }
    } finally {
      setLoadingUsers(false);
    }
  };

  useEffect(() => {
    void loadUsersAndStats();
  }, []);

  const handleSubjectChange = (newSub: SubjectId) => {
    setSubjectId(newSub);
    const sub = SUBJECTS.find((s) => s.id === newSub);
    if (sub && sub.chapters.length > 0) {
      setChapterNo(sub.chapters[0].chapterNo);
      setChapterTitle(sub.chapters[0].title);
    }
  };

  const handleChapterNoChange = (num: number) => {
    setChapterNo(num);
    const chap = selectedSubjectObj.chapters.find((c) => c.chapterNo === num);
    if (chap) {
      setChapterTitle(chap.title);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setQuestionText('');
    setOpt0('');
    setOpt1('');
    setOpt2('');
    setOpt3('');
    setCorrectIndex(0);
    setExplanation('');
    setDifficulty('easy');
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage('');

    const qText = questionText.trim().slice(0, 800);
    const cTitle = chapterTitle.trim().slice(0, 120);
    const o0 = opt0.trim().slice(0, 300);
    const o1 = opt1.trim().slice(0, 300);
    const o2 = opt2.trim().slice(0, 300);
    const o3 = opt3.trim().slice(0, 300);
    const exp = explanation.trim().slice(0, 1000);

    if (qText.length < 5 || !o0 || !o1 || !o2 || !o3 || cTitle.length < 2) {
      setStatusMessage('कृपया प्रश्न, प्रकरण नाव आणि चारही पर्याय पूर्ण भरा.');
      return;
    }

    setSavingQ(true);
    const isFreeSample = subjectId === 'cdp' && chapterNo === 1;
    try {
      const qId =
        editingId || `q_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      if (editingId) {
        await updateDoc(doc(db, 'questions', editingId), {
          level,
          subjectId,
          chapterNo,
          chapterTitle: cTitle,
          questionText: qText,
          options: [o0, o1, o2, o3],
          correctIndex,
          explanation: exp,
          difficulty,
          isFreeSample,
          updatedAt: serverTimestamp(),
        });
        setStatusMessage('प्रश्न यशस्वीरित्या अद्ययावत केला.');
      } else {
        await setDoc(doc(db, 'questions', qId), {
          id: qId,
          level,
          subjectId,
          chapterNo,
          chapterTitle: cTitle,
          questionText: qText,
          options: [o0, o1, o2, o3],
          correctIndex,
          explanation: exp,
          difficulty,
          isFreeSample,
          createdBy: adminUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setStatusMessage('नवीन MCQ प्रश्न यशस्वीरित्या जतन झाला.');
      }
      resetForm();
      onQuestionsChanged();
    } catch (err) {
      handleFirestoreError(
        err,
        editingId ? OperationType.UPDATE : OperationType.CREATE,
        'questions'
      );
    } finally {
      setSavingQ(false);
    }
  };

  const handleEditQuestion = (q: MCQQuestion) => {
    setEditingId(q.id);
    setLevel(q.level);
    setSubjectId(q.subjectId);
    setChapterNo(q.chapterNo);
    setChapterTitle(q.chapterTitle);
    setQuestionText(q.questionText);
    setOpt0(q.options[0]);
    setOpt1(q.options[1]);
    setOpt2(q.options[2]);
    setOpt3(q.options[3]);
    setCorrectIndex(q.correctIndex);
    setExplanation(q.explanation || '');
    setDifficulty(q.difficulty);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteQuestion = async (qId: string) => {
    try {
      await deleteDoc(doc(db, 'questions', qId));
      onQuestionsChanged();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `questions/${qId}`);
    }
  };

  const handleExcelFileSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImportingExcel(true);
    setExcelFeedback(null);

    try {
      const { validQuestions, errors } = await parseQuestionsFromExcel(file);
      if (validQuestions.length === 0) {
        setExcelFeedback({
          errors:
            errors.length > 0
              ? errors.slice(0, 6)
              : ['कोणतेही वैध प्रश्न आढळले नाहीत. कृपया नमुना Excel फॉरमॅट तपासा.'],
        });
        return;
      }

      // Write in Firestore batches (max 400 per batch)
      for (let i = 0; i < validQuestions.length; i += 400) {
        const chunk = validQuestions.slice(i, i + 400);
        const batch = writeBatch(db);
        chunk.forEach((q, idx) => {
          const qId = `q_xl_${Date.now()}_${i + idx}_${Math.random()
            .toString(36)
            .slice(2, 6)}`;
          batch.set(doc(db, 'questions', qId), {
            ...q,
            id: qId,
            createdBy: adminUser.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
      }

      setExcelFeedback({
        ok: `${validQuestions.length} प्रश्न Excel मधून यशस्वीरित्या जोडले गेले.`,
        errors: errors.slice(0, 5),
      });
      onQuestionsChanged();
    } catch (err) {
      setExcelFeedback({
        errors: [
          err instanceof Error
            ? `Excel वाचताना त्रुटी: ${err.message}`
            : 'Excel फाइल वाचताना त्रुटी आली.',
        ],
      });
    } finally {
      setImportingExcel(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleToggleUserPlan = async (targetUser: UserProfile) => {
    const nextPlan: PlanType = targetUser.plan === 'paid' ? 'free' : 'paid';
    const docId = targetUser.uid;
    try {
      if (isLegacyUserDoc(targetUser)) {
        const normalized = buildNormalizedUserPayload(targetUser, docId, {
          plan: nextPlan,
        });
        await setDoc(doc(db, 'users', docId), normalized);
        setUsersList((prev) =>
          prev.map((u) =>
            u.uid === docId
              ? {
                  ...normalized,
                  createdAt: u.createdAt || normalized.createdAt,
                }
              : u
          )
        );
      } else {
        await updateDoc(doc(db, 'users', docId), {
          plan: nextPlan,
          updatedAt: serverTimestamp(),
        });
        setUsersList((prev) =>
          prev.map((u) => (u.uid === docId ? { ...u, plan: nextPlan } : u))
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${docId}`);
    }
  };

  const handleSetApprovalStatus = async (
    targetUser: UserProfile,
    nextStatus: ApprovalStatus
  ) => {
    const docId = targetUser.uid;
    try {
      if (isLegacyUserDoc(targetUser)) {
        const normalized = buildNormalizedUserPayload(targetUser, docId, {
          approvalStatus: nextStatus,
        });
        await setDoc(doc(db, 'users', docId), normalized);
        setUsersList((prev) =>
          prev.map((u) =>
            u.uid === docId
              ? {
                  ...normalized,
                  createdAt: u.createdAt || normalized.createdAt,
                }
              : u
          )
        );
      } else {
        await updateDoc(doc(db, 'users', docId), {
          approvalStatus: nextStatus,
          updatedAt: serverTimestamp(),
        });
        setUsersList((prev) =>
          prev.map((u) =>
            u.uid === docId ? { ...u, approvalStatus: nextStatus } : u
          )
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${docId}`);
    }
  };

  const filteredQuestions = useMemo(() => {
    const search = questionSearch.trim().toLowerCase();
    return allQuestions.filter((q) => {
      if (subjectFilter !== 'all' && q.subjectId !== subjectFilter) return false;
      if (!search) return true;
      return (
        q.questionText.toLowerCase().includes(search) ||
        q.chapterTitle.toLowerCase().includes(search) ||
        q.options.some((o) => o.toLowerCase().includes(search))
      );
    });
  }, [allQuestions, subjectFilter, questionSearch]);

  const totalQuestionPages = Math.max(
    1,
    Math.ceil(filteredQuestions.length / QUESTIONS_PAGE_SIZE)
  );
  const safeQuestionPage = Math.min(questionPage, totalQuestionPages);
  const paginatedQuestions = useMemo(() => {
    const start = (safeQuestionPage - 1) * QUESTIONS_PAGE_SIZE;
    return filteredQuestions.slice(start, start + QUESTIONS_PAGE_SIZE);
  }, [filteredQuestions, safeQuestionPage]);

  const filteredUsers = useMemo(() => {
    return usersList.filter((u) => {
      if (userFilter === 'pending' && u.approvalStatus !== 'pending') return false;
      if (userFilter === 'approved' && u.approvalStatus !== 'approved') return false;
      if (userFilter === 'free' && u.plan !== 'free') return false;
      if (userFilter === 'paid' && u.plan !== 'paid') return false;
      if (userSearch.trim()) {
        const s = userSearch.trim().toLowerCase();
        return (
          u.name.toLowerCase().includes(s) ||
          u.mobile.toLowerCase().includes(s) ||
          (u.loginId || '').toLowerCase().includes(s)
        );
      }
      return true;
    });
  }, [usersList, userFilter, userSearch]);

  const pendingApprovalsCount = usersList.filter(
    (u) => u.role === 'student' && u.approvalStatus === 'pending'
  ).length;
  const paidUsersCount = usersList.filter((u) => u.plan === 'paid').length;
  const adminQuestionsCount = allQuestions.filter((q) => q.source === 'admin').length;

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold text-indigo-700">प्रशासन नियंत्रण कक्ष</p>
          <h1 className="text-2xl font-bold text-slate-900">प्रशासन (Admin) डॅशबोर्ड</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            विद्यार्थ्यांची नोंदणी मंजूर करा, प्लॅन व्यवस्थापित करा आणि Excel द्वारे MCQ प्रश्न जोडा/निर्यात करा.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl shrink-0 overflow-x-auto">
          <button
            type="button"
            onClick={() => setTab('keys')}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors min-h-[40px] whitespace-nowrap ${
              tab === 'keys'
                ? 'bg-white text-indigo-800 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Activation Key जनरेटर
          </button>
          <button
            type="button"
            onClick={() => setTab('users')}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors min-h-[40px] whitespace-nowrap ${
              tab === 'users'
                ? 'bg-white text-indigo-800 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            विद्यार्थी मंजुरी व वापरकर्ते
          </button>
          <button
            type="button"
            onClick={() => setTab('questions')}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors min-h-[40px] whitespace-nowrap ${
              tab === 'questions'
                ? 'bg-white text-indigo-800 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            MCQ व Excel व्यवस्थापन
          </button>
        </div>
      </div>

      {/* Admin KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs font-medium text-slate-500">मंजुरीच्या प्रतीक्षेत</p>
          <p className="text-2xl font-bold text-amber-600 mt-1.5 tabular-nums">
            {pendingApprovalsCount}
          </p>
          <p className="text-xs text-slate-500">एकूण वापरकर्ते: {usersList.length}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs font-medium text-slate-500">PAID PLAN सदस्य</p>
          <p className="text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">
            {paidUsersCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs font-medium text-slate-500">एकूण MCQ प्रश्न</p>
          <p className="text-2xl font-bold text-indigo-700 mt-1.5 tabular-nums">
            {allQuestions.length}
          </p>
          <p className="text-xs text-slate-500 tabular-nums">Admin द्वारे: {adminQuestionsCount}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs font-medium text-slate-500">सोडवलेल्या मॉक टेस्ट्स</p>
          <p className="text-2xl font-bold text-emerald-700 mt-1.5 tabular-nums">
            {attemptsCount}
          </p>
        </div>
      </div>

      {tab === 'keys' ? (
        <ActivationKeyGeneratorPanel allowPinConfig={true} />
      ) : tab === 'questions' ? (
        <div className="space-y-6">
          {/* Excel Import / Export Card */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <FileSpreadsheet className="w-5 h-5 text-emerald-700" />
                  <span>Excel (.xlsx) Import आणि Export</span>
                </h2>
                <p className="text-xs text-slate-600">
                  शेकडो MCQ प्रश्न एकाच वेळी Excel फाइलमधून अपलोड करा किंवा सर्व प्रश्न Excel मध्ये डाउनलोड करा.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void downloadSampleExcelTemplate()}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs sm:text-sm font-semibold hover:bg-slate-50 inline-flex items-center gap-2 min-h-[42px]"
                >
                  <Download className="w-4 h-4" />
                  <span>नमुना Excel टेम्प्लेट</span>
                </button>

                <button
                  type="button"
                  onClick={() => void exportQuestionsToExcel(filteredQuestions)}
                  className="px-3.5 py-2 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-800 text-xs sm:text-sm font-semibold hover:bg-indigo-100 inline-flex items-center gap-2 min-h-[42px]"
                >
                  <Download className="w-4 h-4" />
                  <span>Excel Export ({filteredQuestions.length})</span>
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx"
                  onChange={handleExcelFileSelected}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={importingExcel}
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs sm:text-sm font-semibold hover:bg-emerald-800 inline-flex items-center gap-2 min-h-[42px] disabled:opacity-60"
                >
                  <Upload className="w-4 h-4" />
                  <span>{importingExcel ? 'Import सुरू आहे...' : 'Excel Import (.xlsx)'}</span>
                </button>
              </div>
            </div>

            {excelFeedback && (
              <div className="space-y-2 pt-1">
                {excelFeedback.ok && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{excelFeedback.ok}</span>
                  </div>
                )}
                {excelFeedback.errors && excelFeedback.errors.length > 0 && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs space-y-1">
                    {excelFeedback.errors.map((errText, idx) => (
                      <div key={idx} className="flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{errText}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Add / Edit MCQ Form */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 h-fit">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Plus className="w-5 h-5 text-indigo-700" />
                  <span>{editingId ? 'MCQ प्रश्न संपादित करा' : 'नवीन MCQ प्रश्न जोडा'}</span>
                </h2>
                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-900"
                  >
                    रद्द करा
                  </button>
                )}
              </div>

              <form onSubmit={handleSaveQuestion} className="space-y-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      विषय निवडा
                    </label>
                    <select
                      value={subjectId}
                      onChange={(e) => handleSubjectChange(e.target.value as SubjectId)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white min-h-[42px]"
                    >
                      {SUBJECTS.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.shortName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      परीक्षा स्तर
                    </label>
                    <select
                      value={level}
                      onChange={(e) =>
                        setLevel(e.target.value as 'primary' | 'secondary' | 'both')
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white min-h-[42px]"
                    >
                      <option value="both">दोन्ही (पेपर १ व २)</option>
                      <option value="primary">प्राथमिक (पेपर १)</option>
                      <option value="secondary">माध्यमिक (पेपर २)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      प्रकरण क्र.
                    </label>
                    <select
                      value={chapterNo}
                      onChange={(e) => handleChapterNoChange(Number(e.target.value))}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white min-h-[42px]"
                    >
                      {selectedSubjectObj.chapters.map((c) => (
                        <option key={c.chapterNo} value={c.chapterNo}>
                          प्रकरण {c.chapterNo}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      प्रकरण शीर्षक
                    </label>
                    <input
                      type="text"
                      value={chapterTitle}
                      onChange={(e) => setChapterTitle(e.target.value)}
                      maxLength={120}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm min-h-[42px]"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    प्रश्न (Question)
                  </label>
                  <textarea
                    rows={3}
                    value={questionText}
                    onChange={(e) => setQuestionText(e.target.value)}
                    maxLength={800}
                    placeholder="येथे मराठी किंवा इंग्रजीमध्ये प्रश्न लिहा..."
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    चार पर्याय (Options)
                  </label>
                  {[
                    { val: opt0, set: setOpt0, label: 'अ' },
                    { val: opt1, set: setOpt1, label: 'ब' },
                    { val: opt2, set: setOpt2, label: 'क' },
                    { val: opt3, set: setOpt3, label: 'ड' },
                  ].map((o, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="w-8 h-10 rounded-lg bg-slate-100 text-slate-800 text-xs font-bold flex items-center justify-center shrink-0">
                        {o.label}
                      </span>
                      <input
                        type="text"
                        value={o.val}
                        onChange={(e) => o.set(e.target.value)}
                        maxLength={300}
                        placeholder={`पर्याय ${o.label}`}
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm min-h-[40px]"
                        required
                      />
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      बरोबर उत्तर
                    </label>
                    <select
                      value={correctIndex}
                      onChange={(e) =>
                        setCorrectIndex(Number(e.target.value) as 0 | 1 | 2 | 3)
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white min-h-[42px]"
                    >
                      {OPTION_LABELS.map((lbl, idx) => (
                        <option key={idx} value={idx}>
                          पर्याय {lbl}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      काठिण्य पातळी
                    </label>
                    <select
                      value={difficulty}
                      onChange={(e) =>
                        setDifficulty(e.target.value as 'easy' | 'medium' | 'hard')
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white min-h-[42px]"
                    >
                      <option value="easy">सोपे</option>
                      <option value="medium">मध्यम</option>
                      <option value="hard">कठीण</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    स्पष्टीकरण (Explanation)
                  </label>
                  <textarea
                    rows={2}
                    value={explanation}
                    onChange={(e) => setExplanation(e.target.value)}
                    maxLength={1000}
                    placeholder="योग्य उत्तराचे संक्षिप्त स्पष्टीकरण..."
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>

                {statusMessage && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{statusMessage}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={savingQ}
                  className="w-full py-2.5 px-4 bg-indigo-700 text-white text-sm font-semibold rounded-xl hover:bg-indigo-800 transition-colors min-h-[44px] disabled:opacity-60"
                >
                  {savingQ
                    ? 'जतन होत आहे...'
                    : editingId
                    ? 'बदल जतन करा'
                    : 'MCQ प्रश्न प्रकाशित करा'}
                </button>
              </form>
            </div>

            {/* Question List */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <FileQuestion className="w-5 h-5 text-indigo-700" />
                  <span>
                    सर्व प्रश्न ({filteredQuestions.length})
                    {loadingQuestions ? ' · लोड होत आहे...' : ''}
                  </span>
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={questionSearch}
                      onChange={(e) => {
                        setQuestionSearch(e.target.value);
                        setQuestionPage(1);
                      }}
                      placeholder="प्रश्न शोधा..."
                      className="pl-9 pr-3 py-2 border border-slate-300 rounded-xl text-sm min-h-[40px]"
                    />
                  </div>
                  <select
                    value={subjectFilter}
                    onChange={(e) => {
                      setSubjectFilter(e.target.value as 'all' | SubjectId);
                      setQuestionPage(1);
                    }}
                    className="px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white min-h-[40px]"
                  >
                    <option value="all">सर्व विषय</option>
                    {SUBJECTS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.shortName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-3 max-h-[680px] overflow-y-auto pr-1">
                {paginatedQuestions.map((q) => {
                  const subName =
                    SUBJECTS.find((s) => s.id === q.subjectId)?.shortName || q.subjectId;
                  const isCustom = q.source === 'admin';
                  const diffLabel =
                    q.difficulty === 'easy'
                      ? 'सोपे'
                      : q.difficulty === 'medium'
                      ? 'मध्यम'
                      : 'कठीण';
                  return (
                    <div
                      key={q.id}
                      className="border border-slate-200 rounded-xl p-4 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-xs font-semibold text-indigo-700">
                          {subName} · प्रकरण {q.chapterNo} · {diffLabel} ·{' '}
                          {isCustom ? 'Admin प्रश्न' : 'मूळ अभ्यासक्रम'}
                        </p>
                        {isCustom && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleEditQuestion(q)}
                              className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
                              aria-label="संपादित करा"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteQuestion(q.id)}
                              className="p-2 rounded-lg text-red-600 hover:bg-red-50"
                              aria-label="काढून टाका"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>
                      <p className="text-sm font-bold text-slate-900">{q.questionText}</p>
                      <p className="text-xs text-emerald-700 font-semibold">
                        बरोबर उत्तर ({OPTION_LABELS[q.correctIndex]}): {q.options[q.correctIndex]}
                      </p>
                    </div>
                  );
                })}
              </div>

              {totalQuestionPages > 1 && (
                <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-100 text-xs font-semibold text-slate-600">
                  <span className="tabular-nums">
                    पान {safeQuestionPage} / {totalQuestionPages}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={safeQuestionPage <= 1}
                      onClick={() => setQuestionPage((p) => Math.max(1, p - 1))}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 min-h-[36px]"
                    >
                      मागील पान
                    </button>
                    <button
                      type="button"
                      disabled={safeQuestionPage >= totalQuestionPages}
                      onClick={() =>
                        setQuestionPage((p) => Math.min(totalQuestionPages, p + 1))
                      }
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 min-h-[36px]"
                    >
                      पुढील पान
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* User Management & Approval Tab */
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Users className="w-5 h-5 text-indigo-700" />
              <span>विद्यार्थी मंजुरी व वापरकर्ता व्यवस्थापन ({filteredUsers.length})</span>
            </h2>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="User ID, नाव किंवा मोबाईल..."
                  className="pl-9 pr-3 py-2 border border-slate-300 rounded-xl text-sm min-h-[40px]"
                />
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl flex-wrap">
                {(
                  [
                    { id: 'all', label: 'सर्व' },
                    { id: 'pending', label: 'प्रलंबित' },
                    { id: 'approved', label: 'मंजूर' },
                    { id: 'free', label: 'FREE' },
                    { id: 'paid', label: 'PAID' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setUserFilter(f.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      userFilter === f.id
                        ? 'bg-white text-indigo-800 shadow-sm'
                        : 'text-slate-600'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {loadingUsers ? (
            <div className="py-10 text-center text-sm text-slate-500">
              वापरकर्त्यांची यादी लोड होत आहे...
            </div>
          ) : usersLoadError ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm text-red-700 font-medium">{usersLoadError}</p>
              <button
                type="button"
                onClick={() => void loadUsersAndStats()}
                className="px-4 py-2 rounded-xl bg-indigo-700 text-white text-xs font-semibold hover:bg-indigo-800"
              >
                पुन्हा प्रयत्न करा
              </button>
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              निवडलेल्या निकषांनुसार कोणताही वापरकर्ता आढळला नाही.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                    <th className="py-3 pr-3">User ID</th>
                    <th className="py-3 px-3">नाव व मोबाईल</th>
                    <th className="py-3 px-3">स्तर व गट</th>
                    <th className="py-3 px-3">मंजुरी स्थिती</th>
                    <th className="py-3 px-3">प्लॅन</th>
                    <th className="py-3 pl-3 text-right">कृती</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredUsers.map((u) => (
                    <tr key={u.uid} className="hover:bg-slate-50/70">
                      <td className="py-3.5 pr-3 font-mono font-bold text-indigo-800 text-xs whitespace-nowrap">
                        {u.loginId || '—'}
                      </td>
                      <td className="py-3.5 px-3">
                        <p className="font-bold text-slate-900">
                          {u.name}
                          {u.role === 'admin' && (
                            <span className="ml-1.5 text-xs font-semibold text-indigo-700">
                              (Admin)
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-slate-500 tabular-nums">{u.mobile}</p>
                      </td>
                      <td className="py-3.5 px-3 text-slate-600 text-xs">
                        {getLevelLabel(u.level)}
                        {u.level === 'secondary' ? ` · ${getStreamLabel(u.stream)}` : ''}
                      </td>
                      <td className="py-3.5 px-3 text-xs font-bold whitespace-nowrap">
                        {u.approvalStatus === 'approved' ? (
                          <span className="text-emerald-700">मंजूर (Approved)</span>
                        ) : u.approvalStatus === 'rejected' ? (
                          <span className="text-red-700">नाकारले</span>
                        ) : (
                          <span className="text-amber-700">प्रलंबित (Pending)</span>
                        )}
                      </td>
                      <td className="py-3.5 px-3">
                        <span
                          className={`text-xs font-bold ${
                            u.plan === 'paid' ? 'text-amber-700' : 'text-slate-600'
                          }`}
                        >
                          {u.plan === 'paid' ? 'PAID' : 'FREE'}
                        </span>
                      </td>
                      <td className="py-3.5 pl-3 text-right">
                        <div className="inline-flex items-center gap-1.5 justify-end flex-wrap">
                          {u.role !== 'admin' && u.approvalStatus !== 'approved' && (
                            <button
                              type="button"
                              onClick={() => void handleSetApprovalStatus(u, 'approved')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 min-h-[34px] whitespace-nowrap"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Approve</span>
                            </button>
                          )}
                          {u.role !== 'admin' && u.approvalStatus !== 'rejected' && (
                            <button
                              type="button"
                              onClick={() => void handleSetApprovalStatus(u, 'rejected')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50 min-h-[34px] whitespace-nowrap"
                            >
                              <X className="w-3.5 h-3.5" />
                              <span>थांबवा</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleToggleUserPlan(u)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors min-h-[34px] whitespace-nowrap ${
                              u.plan === 'paid'
                                ? 'border-slate-300 text-slate-700 hover:bg-slate-100'
                                : 'border-amber-500 bg-amber-50 text-amber-800 hover:bg-amber-100'
                            }`}
                          >
                            <Crown className="w-3.5 h-3.5" />
                            <span>{u.plan === 'paid' ? 'FREE करा' : 'PAID करा'}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
