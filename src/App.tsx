import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  AlertTriangle,
  Award,
  BookOpen,
  ClipboardCheck,
  Clock,
  Copy,
  Crown,
  LayoutDashboard,
  LogOut,
  RefreshCw,
  Shield,
  XCircle,
} from 'lucide-react';
import { AuthPortal } from './components/AuthPortal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PlanUpgradeModal } from './components/PlanUpgradeModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { StudentDashboard } from './components/StudentDashboard';
import { getLevelLabel, getStreamLabel, getSubjectsForUser } from './data/curriculum';
import { getActiveLicense, getOrCreateDeviceCode } from './lib/activationKey';
import {
  clearOfflineProfile,
  loadOfflineAttempts,
  loadOfflineProfile,
  loadOfflineProgressMap,
} from './lib/offlineStorage';
import {
  areSubjectsCached,
  getCachedStarterQuestions,
  loadAllStarterQuestions,
  loadSubjectsQuestions,
} from './lib/questionLoader';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  buildNormalizedUserPayload,
  db,
  handleFirestoreError,
  isLegacyUserDoc,
  OperationType,
} from './lib/firebase';
import {
  MCQQuestion,
  StudyProgress,
  SubjectId,
  TestAttempt,
  UserProfile,
} from './types';

const StudyWorkspace = lazy(() =>
  import('./components/StudyWorkspace').then((m) => ({ default: m.StudyWorkspace }))
);
const MockTestEngine = lazy(() =>
  import('./components/MockTestEngine').then((m) => ({ default: m.MockTestEngine }))
);
const ResultsView = lazy(() =>
  import('./components/ResultsView').then((m) => ({ default: m.ResultsView }))
);
const AdminDashboard = lazy(() =>
  import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);

type ActiveTab = 'dashboard' | 'study' | 'mock' | 'results' | 'admin';

function TabLoadingFallback() {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-2">
      <p className="text-base font-bold text-indigo-800">विभाग लोड होत आहे...</p>
      <p className="text-xs text-slate-500">कृपया काही क्षण प्रतीक्षा करा.</p>
    </div>
  );
}

function PortalShell() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [profileLoadError, setProfileLoadError] = useState<string>('');
  const [copiedId, setCopiedId] = useState(false);

  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [selectedSubjectId, setSelectedSubjectId] = useState<SubjectId>('cdp');
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  const [starterQuestions, setStarterQuestions] = useState<MCQQuestion[]>(() =>
    getCachedStarterQuestions()
  );
  const [loadingStarter, setLoadingStarter] = useState(false);
  const [starterError, setStarterError] = useState('');

  const [adminQuestions, setAdminQuestions] = useState<MCQQuestion[]>([]);
  const [progressMap, setProgressMap] = useState<Record<string, StudyProgress>>({});
  const [attempts, setAttempts] = useState<TestAttempt[]>([]);

  const isBootstrappedAdmin =
    firebaseUser?.email === BOOTSTRAPPED_ADMIN_EMAIL &&
    firebaseUser?.emailVerified === true;

  const isAdmin = userProfile?.role === 'admin' || isBootstrappedAdmin;

  const mergedQuestions = useMemo(() => {
    const map = new Map<string, MCQQuestion>();
    for (const q of starterQuestions) {
      map.set(q.id, q);
    }
    for (const q of adminQuestions) {
      map.set(q.id, { ...q, source: 'admin' });
    }
    return Array.from(map.values());
  }, [starterQuestions, adminQuestions]);

  // Lazy-load only the subject JSON bundles required by the active tab & user level
  useEffect(() => {
    if (!userProfile) return;
    if (!isAdmin && userProfile.approvalStatus !== 'approved') return;

    let cancelled = false;

    const ensureRequiredQuestions = async () => {
      let targetSubjects: SubjectId[] = [];
      let loadAll = false;

      if (activeTab === 'study') {
        targetSubjects = [selectedSubjectId];
      } else if (activeTab === 'mock') {
        targetSubjects =
          userProfile.level === 'primary'
            ? ['marathi', 'english', 'cdp', 'maths_p1', 'evs']
            : ['marathi', 'english', 'cdp', 'maths_p2', 'science', 'social_science'];
      } else if (activeTab === 'results') {
        targetSubjects =
          userProfile.level === 'primary'
            ? ['marathi', 'english', 'cdp', 'maths_p1', 'evs', 'hindi']
            : ['marathi', 'english', 'cdp', 'maths_p2', 'science', 'social_science', 'hindi'];
      } else if (activeTab === 'admin' && isAdmin) {
        loadAll = true;
      } else {
        // On dashboard, no need to block or load all 10,500+ starter questions upfront;
        // preload only the user's primary study subjects lightly if needed
        targetSubjects = getSubjectsForUser(userProfile.level, userProfile.stream)
          .slice(0, 1)
          .map((s) => s.id);
      }

      if (!loadAll && (targetSubjects.length === 0 || areSubjectsCached(targetSubjects))) {
        setStarterQuestions(getCachedStarterQuestions());
        return;
      }

      setLoadingStarter(true);
      setStarterError('');
      try {
        const loaded = loadAll
          ? await loadAllStarterQuestions()
          : await loadSubjectsQuestions(targetSubjects);
        if (!cancelled) {
          setStarterQuestions(loaded);
        }
      } catch (err) {
        if (!cancelled) {
          setStarterError(
            err instanceof Error ? err.message : 'प्रश्नसंच लोड करताना त्रुटी आली.'
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingStarter(false);
        }
      }
    };

    void ensureRequiredQuestions();
    return () => {
      cancelled = true;
    };
  }, [activeTab, selectedSubjectId, userProfile, isAdmin]);

  const loadQuestionsForUser = useCallback(
    async (profile: UserProfile, adminFlag: boolean) => {
      if (profile.isOfflineLocal) return;
      if (!adminFlag && profile.approvalStatus !== 'approved') return;
      try {
        const qRef = collection(db, 'questions');
        const qQuery =
          adminFlag || profile.plan === 'paid'
            ? query(qRef, limit(200))
            : query(qRef, where('isFreeSample', '==', true), limit(50));
        const snap = await getDocs(qQuery);
        const list: MCQQuestion[] = [];
        snap.forEach((d) => list.push({ ...(d.data() as MCQQuestion), source: 'admin' }));
        setAdminQuestions(list);
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.LIST, 'questions');
        } catch (logged) {
          console.warn('Could not load custom questions:', logged);
        }
      }
    },
    []
  );

  const loadStudentData = useCallback(
    async (uid: string, approvedOrAdmin: boolean) => {
      if (!approvedOrAdmin) return;
      try {
        const progSnap = await getDocs(
          query(collection(db, 'studyProgress', uid, 'subjects'), limit(20))
        );
        const pMap: Record<string, StudyProgress> = {};
        progSnap.forEach((d) => {
          const data = d.data() as StudyProgress;
          pMap[data.subjectId] = data;
        });
        setProgressMap(pMap);

        const attSnap = await getDocs(
          query(collection(db, 'testAttempts'), where('userId', '==', uid), limit(50))
        );
        const attList: TestAttempt[] = [];
        attSnap.forEach((d) => attList.push(d.data() as TestAttempt));
        attList.sort((a, b) => (b.id > a.id ? 1 : -1));
        setAttempts(attList);
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.LIST, 'studyProgress / testAttempts');
        } catch (logged) {
          console.warn('Could not load student data:', logged);
        }
      }
    },
    []
  );

  const refreshProfile = useCallback(
    async (fbUser: User) => {
      setLoadingProfile(true);
      setProfileLoadError('');
      try {
        const docSnap = await getDoc(doc(db, 'users', fbUser.uid));
        if (docSnap.exists()) {
          const rawProf = docSnap.data() as UserProfile;
          let prof: UserProfile = { ...rawProf, uid: rawProf.uid || fbUser.uid };
          const isBootstrapped =
            fbUser.email === BOOTSTRAPPED_ADMIN_EMAIL && fbUser.emailVerified;

          if (
            isBootstrapped &&
            (prof.role !== 'admin' ||
              prof.approvalStatus !== 'approved' ||
              isLegacyUserDoc(prof))
          ) {
            const normalized = buildNormalizedUserPayload(prof, fbUser.uid, {
              role: 'admin',
              loginId: 'ADMIN',
              approvalStatus: 'approved',
            });
            try {
              await setDoc(doc(db, 'users', fbUser.uid), normalized);
            } catch (syncErr) {
              console.warn('Could not sync admin profile schema:', syncErr);
            }
            prof = {
              ...normalized,
              createdAt: prof.createdAt || normalized.createdAt,
            };
          }

          const localLicense = getActiveLicense(prof.deviceCode || getOrCreateDeviceCode());
          if (localLicense.isActive && prof.plan !== 'paid') {
            prof = {
              ...prof,
              plan: 'paid',
              planExpiresAt: localLicense.expiresAt ?? undefined,
            };
          }

          const adminFlag = prof.role === 'admin' || isBootstrapped;
          const canAccess = adminFlag || prof.approvalStatus === 'approved';
          setUserProfile(prof);
          if (adminFlag) {
            setActiveTab((prev) => (prev === 'dashboard' ? 'admin' : prev));
          }
          await Promise.all([
            loadQuestionsForUser(prof, adminFlag),
            loadStudentData(fbUser.uid, canAccess),
          ]);
        } else {
          setUserProfile(null);
        }
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.GET, `users/${fbUser.uid}`);
        } catch (wrapped) {
          const msg =
            wrapped instanceof Error
              ? wrapped.message
              : 'खाते माहिती लोड करताना अडचण आली.';
          setProfileLoadError(msg);
        }
      } finally {
        setLoadingProfile(false);
        setAuthReady(true);
      }
    },
    [loadQuestionsForUser, loadStudentData]
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (!fbUser) {
        const offlineProf = loadOfflineProfile();
        if (offlineProf) {
          setUserProfile(offlineProf);
          setProgressMap(loadOfflineProgressMap());
          setAttempts(loadOfflineAttempts());
        } else {
          setUserProfile(null);
          setProgressMap({});
          setAttempts([]);
        }
        setProfileLoadError('');
        setAdminQuestions([]);
        setAuthReady(true);
        return;
      }
      await refreshProfile(fbUser);
    });
    return unsub;
  }, [refreshProfile]);

  const handleProfileSaved = async (profile: UserProfile) => {
    setProfileLoadError('');
    setUserProfile(profile);
    const adminFlag = profile.role === 'admin' || isBootstrappedAdmin;
    const canAccess = adminFlag || profile.approvalStatus === 'approved';
    if (adminFlag) {
      setActiveTab('admin');
    }
    await Promise.all([
      loadQuestionsForUser(profile, adminFlag),
      loadStudentData(profile.uid, canAccess),
    ]);
  };

  const handleOfflineStudentStarted = (profile: UserProfile) => {
    setProfileLoadError('');
    setUserProfile(profile);
    setProgressMap(loadOfflineProgressMap());
    setAttempts(loadOfflineAttempts());
    setActiveTab('dashboard');
  };

  const handleLogout = async () => {
    if (firebaseUser) {
      await signOut(auth);
    }
    clearOfflineProfile();
    setUserProfile(null);
    setProfileLoadError('');
    setActiveTab('dashboard');
  };

  if (!authReady || loadingProfile) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-2xl px-6 py-5 text-center space-y-2">
          <p className="text-lg font-bold text-indigo-800">महा-TET अभ्यासिका</p>
          <p className="text-sm text-slate-600">तुमचे अभ्यास खाते लोड होत आहे...</p>
        </div>
      </div>
    );
  }

  if (firebaseUser && profileLoadError && !userProfile) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">खाते लोड करताना अडचण</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            इंटरनेट किंवा सर्व्हर कनेक्शनमुळे तुमची माहिती मिळू शकली नाही. कृपया पुन्हा प्रयत्न करा किंवा लॉगआउट करून पुन्हा लॉगिन करा.
          </p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => void refreshProfile(firebaseUser)}
              className="flex-1 py-2.5 px-4 bg-indigo-700 text-white text-sm font-semibold rounded-xl hover:bg-indigo-800 inline-flex items-center justify-center gap-2 min-h-[44px]"
            >
              <RefreshCw className="w-4 h-4" />
              <span>पुन्हा प्रयत्न करा</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="flex-1 py-2.5 px-4 border border-slate-300 text-slate-700 text-sm font-semibold rounded-xl hover:bg-slate-50 inline-flex items-center justify-center gap-2 min-h-[44px]"
            >
              <LogOut className="w-4 h-4" />
              <span>लॉगआउट</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!userProfile) {
    return (
      <AuthPortal
        pendingGoogleUser={firebaseUser}
        onProfileSaved={handleProfileSaved}
        onOfflineStudentStarted={handleOfflineStudentStarted}
        onCancelPendingGoogle={handleLogout}
      />
    );
  }

  // Approval Gate for non-admin students
  if (!isAdmin && userProfile.approvalStatus !== 'approved') {
    const isRejected = userProfile.approvalStatus === 'rejected';
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-5">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 space-y-5">
          <div className="flex items-center gap-3">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                isRejected ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-600'
              }`}
            >
              {isRejected ? <XCircle className="w-6 h-6" /> : <Clock className="w-6 h-6" />}
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                {isRejected ? 'नोंदणी नाकारली आहे' : 'Admin मंजुरीच्या प्रतीक्षेत'}
              </h1>
              <p className="text-xs text-slate-500">
                {userProfile.name} · {getLevelLabel(userProfile.level)}
              </p>
            </div>
          </div>

          <p className="text-sm text-slate-600 leading-relaxed">
            {isRejected
              ? 'तुमची विद्यार्थी नोंदणी प्रशासनाकडून नाकारण्यात आली आहे. अधिक माहितीसाठी प्रशासनाशी संपर्क साधा.'
              : 'तुमची नोंदणी यशस्वी झाली आहे. Admin ने तुमचे खाते मंजूर (Approve) केल्यानंतर तुम्ही या User ID आणि पासवर्डद्वारे अभ्यास डॅशबोर्डवर प्रवेश करू शकाल.'}
          </p>

          <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-indigo-700">तुमचा Student User ID</p>
              <p className="text-xl font-mono font-bold text-indigo-950 tracking-wider">
                {userProfile.loginId}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(userProfile.loginId);
                setCopiedId(true);
                setTimeout(() => setCopiedId(false), 2000);
              }}
              className="px-3 py-2 rounded-lg bg-white border border-indigo-200 text-indigo-800 text-xs font-bold inline-flex items-center gap-1.5 min-h-[38px]"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{copiedId ? 'कॉपी झाले' : 'कॉपी'}</span>
            </button>
          </div>

          <div className="flex items-center gap-3 pt-1">
            {!isRejected && (
              <button
                type="button"
                onClick={() => firebaseUser && void refreshProfile(firebaseUser)}
                className="flex-1 py-2.5 px-4 bg-indigo-700 text-white text-sm font-semibold rounded-xl hover:bg-indigo-800 inline-flex items-center justify-center gap-2 min-h-[44px]"
              >
                <RefreshCw className="w-4 h-4" />
                <span>स्थिती तपासा</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="flex-1 py-2.5 px-4 border border-slate-300 text-slate-700 text-sm font-semibold rounded-xl hover:bg-slate-50 inline-flex items-center justify-center gap-2 min-h-[44px]"
            >
              <LogOut className="w-4 h-4" />
              <span>लॉगआउट</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const navItems: { id: ActiveTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'dashboard', label: 'डॅशबोर्ड', icon: LayoutDashboard },
    { id: 'study', label: 'अभ्यास', icon: BookOpen },
    { id: 'mock', label: 'मॉक टेस्ट', icon: ClipboardCheck },
    { id: 'results', label: 'निकाल', icon: Award },
    ...(isAdmin ? [{ id: 'admin' as ActiveTab, label: 'प्रशासन', icon: Shield }] : []),
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 p-5 justify-between">
        <div className="space-y-6">
          <div>
            <p className="text-xl font-bold text-indigo-800 tracking-tight">महा-TET अभ्यासिका</p>
            <p className="text-xs text-slate-500 mt-1">
              {getLevelLabel(userProfile.level)}
              {userProfile.level === 'secondary'
                ? ` · ${getStreamLabel(userProfile.stream)}`
                : ''}
            </p>
          </div>

          <nav className="space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-3 transition-colors min-h-[44px] ${
                    isActive
                      ? 'bg-indigo-700 text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 border-t border-slate-100 pt-4">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1">
            <p className="text-sm font-bold text-slate-900 truncate">{userProfile.name}</p>
            <p className="text-xs font-mono text-indigo-700 font-semibold truncate">
              {userProfile.isOfflineLocal ? `कोड: ${userProfile.deviceCode}` : `ID: ${userProfile.loginId}`}
            </p>
            <p
              className={`text-xs font-bold pt-0.5 ${
                userProfile.plan === 'paid' ? 'text-amber-700' : 'text-indigo-700'
              }`}
            >
              {userProfile.plan === 'paid' ? 'PAID PLAN सक्रिय' : 'FREE PLAN'}
            </p>
          </div>

          <PWAInstallButton />

          {userProfile.plan === 'free' && (
            <button
              type="button"
              onClick={() => setUpgradeOpen(true)}
              className="w-full py-2.5 px-3 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 transition-colors flex items-center justify-center gap-2 min-h-[44px]"
            >
              <Crown className="w-4 h-4" />
              <span>PAID PLAN घ्या (₹४९९)</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleLogout}
            className="w-full py-2.5 px-3 rounded-xl border border-slate-200 text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors flex items-center justify-center gap-2 min-h-[44px]"
          >
            <LogOut className="w-4 h-4" />
            <span>{userProfile.isOfflineLocal ? 'प्रोफाइल बदला' : 'लॉगआउट'}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Compact Top App Bar (52px) */}
      <header className="lg:hidden sticky top-0 z-30 h-[52px] bg-white/95 backdrop-blur-md border-b border-slate-200 px-3.5 flex items-center justify-between gap-2 pt-safe">
        <span className="text-base font-bold text-indigo-800 whitespace-nowrap shrink-0">
          महा-TET अभ्यासिका
        </span>

        <div className="flex items-center gap-1.5 shrink-0">
          <PWAInstallButton compact={true} />
          {userProfile.plan === 'free' ? (
            <button
              type="button"
              onClick={() => setUpgradeOpen(true)}
              className="px-3 py-2 rounded-lg bg-amber-600 text-white text-xs font-bold whitespace-nowrap min-h-[44px]"
            >
              PAID घ्या
            </button>
          ) : (
            <span className="text-xs font-bold text-amber-700 whitespace-nowrap px-1.5">PAID</span>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="w-11 h-11 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600"
            aria-label="बाहेर पडा"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 lg:pl-64 pb-24 lg:pb-6">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-7 space-y-4">
          <OfflineIndicator />

          {starterError && (
            <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-sm text-red-800 flex items-center justify-between gap-3">
              <span>{starterError}</span>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-3 py-1.5 rounded-lg bg-white border border-red-200 text-xs font-semibold text-red-700 shrink-0 min-h-[38px]"
              >
                पुन्हा लोड करा
              </button>
            </div>
          )}

          {activeTab === 'dashboard' && (
            <StudentDashboard
              user={userProfile}
              questions={mergedQuestions}
              progressMap={progressMap}
              attempts={attempts}
              onSelectSubject={(subId) => {
                setSelectedSubjectId(subId);
                setActiveTab('study');
              }}
              onGoToMockTest={() => setActiveTab('mock')}
              onOpenUpgrade={() => setUpgradeOpen(true)}
            />
          )}

          {activeTab === 'study' && (
            <Suspense fallback={<TabLoadingFallback />}>
              <StudyWorkspace
                key={selectedSubjectId}
                user={userProfile}
                subjectId={selectedSubjectId}
                questions={mergedQuestions}
                loadingQuestions={loadingStarter}
                progress={progressMap[selectedSubjectId]}
                onProgressUpdated={(updated) =>
                  setProgressMap((prev) => ({ ...prev, [updated.subjectId]: updated }))
                }
                onBackToDashboard={() => setActiveTab('dashboard')}
                onOpenUpgrade={() => setUpgradeOpen(true)}
              />
            </Suspense>
          )}

          {activeTab === 'mock' && (
            <Suspense fallback={<TabLoadingFallback />}>
              <MockTestEngine
                user={userProfile}
                questions={mergedQuestions}
                loadingQuestions={loadingStarter}
                attempts={attempts}
                onAttemptSaved={(newAttempt) => {
                  setAttempts((prev) => [newAttempt, ...prev]);
                  setActiveTab('results');
                }}
                onOpenUpgrade={() => setUpgradeOpen(true)}
              />
            </Suspense>
          )}

          {activeTab === 'results' && (
            <Suspense fallback={<TabLoadingFallback />}>
              <ResultsView
                attempts={attempts}
                questions={mergedQuestions}
                onStartMockTest={() => setActiveTab('mock')}
              />
            </Suspense>
          )}

          {activeTab === 'admin' && isAdmin && (
            <Suspense fallback={<TabLoadingFallback />}>
              <AdminDashboard
                adminUser={userProfile}
                allQuestions={mergedQuestions}
                loadingQuestions={loadingStarter}
                onQuestionsChanged={() => loadQuestionsForUser(userProfile, isAdmin)}
              />
            </Suspense>
          )}
        </div>
      </main>

      {/* Mobile Fixed Thumb-Zone Bottom Tab Bar (60px + safe-area) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 min-h-[60px] pb-safe bg-white/95 backdrop-blur-md border-t border-slate-200 grid"
        style={{ gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))` }}
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] transition-colors ${
                isActive ? 'text-indigo-700 font-bold' : 'text-slate-500 font-medium'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[11px] leading-none whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Plan Upgrade Modal */}
      <PlanUpgradeModal
        isOpen={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        user={userProfile}
        onUpgraded={(updated) => {
          setUserProfile(updated);
          void loadQuestionsForUser(updated, isAdmin);
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PortalShell />
    </ErrorBoundary>
  );
}
