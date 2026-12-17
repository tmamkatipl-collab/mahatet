import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  User,
} from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  AlertCircle,
  BookOpen,
  Check,
  Copy,
  GraduationCap,
  IdCard,
  KeyRound,
  Lock,
  Mail,
  Phone,
  Shield,
  Smartphone,
  User as UserIcon,
} from 'lucide-react';
import { getSubjectsForUser } from '../data/curriculum';
import {
  getActiveLicense,
  getOrCreateDeviceCode,
  PLAN_PRICE_LABEL,
  verifyAndActivateKey,
  verifyOfflineAdminPin,
} from '../lib/activationKey';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  generateStudentLoginId,
  googleProvider,
  handleFirestoreError,
  loginIdToAuthEmail,
  OperationType,
} from '../lib/firebase';
import { saveOfflineProfile } from '../lib/offlineStorage';
import { ExamLevel, SecondaryStream, UserProfile } from '../types';
import { ActivationKeyGeneratorPanel } from './ActivationKeyGeneratorPanel';
import { OfflineIndicator } from './OfflineIndicator';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthPortalProps {
  pendingGoogleUser: User | null;
  onProfileSaved: (profile: UserProfile) => void;
  onOfflineStudentStarted: (profile: UserProfile) => void;
  onCancelPendingGoogle: () => void;
}

type AuthMode = 'offline_start' | 'student_login' | 'admin_login';

export const AuthPortal: React.FC<AuthPortalProps> = ({
  pendingGoogleUser,
  onProfileSaved,
  onOfflineStudentStarted,
  onCancelPendingGoogle,
}) => {
  const [mode, setMode] = useState<AuthMode>('offline_start');
  const [name, setName] = useState(pendingGoogleUser?.displayName || '');
  const [mobile, setMobile] = useState('');
  const [loginIdInput, setLoginIdInput] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [password, setPassword] = useState('');
  const [level, setLevel] = useState<ExamLevel>('primary');
  const [stream, setStream] = useState<SecondaryStream>('science_math');
  const [activationKeyInput, setActivationKeyInput] = useState('');
  const [showKeyField, setShowKeyField] = useState(false);

  // Offline Admission PIN unlock for key generator
  const [adminPin, setAdminPin] = useState('');
  const [offlineKeygenUnlocked, setOfflineKeygenUnlocked] = useState(false);

  // Online student sub-toggle inside student_login tab
  const [onlineStudentAction, setOnlineStudentAction] = useState<'login' | 'register'>('login');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [registeredReceipt, setRegisteredReceipt] = useState<UserProfile | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  const deviceCode = getOrCreateDeviceCode();
  const existingLicense = getActiveLicense(deviceCode);
  const effectiveStream: SecondaryStream = level === 'primary' ? 'none' : stream;
  const previewSubjects = getSubjectsForUser(level, effectiveStream);

  const validateMobile = (val: string) => /^[0-9]{10}$/.test(val.trim());

  const handleCopyDeviceCode = () => {
    void navigator.clipboard?.writeText(deviceCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleOfflineStudentStart = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = name.trim();
    const cleanMobile = mobile.trim();

    if (cleanName.length < 2 || cleanName.length > 80) {
      setErrorMsg('कृपया किमान २ अक्षरांचे पूर्ण नाव प्रविष्ट करा.');
      return;
    }
    if (!validateMobile(cleanMobile)) {
      setErrorMsg('कृपया १० अंकी वैध मोबाईल नंबर प्रविष्ट करा.');
      return;
    }

    if (activationKeyInput.trim()) {
      const res = verifyAndActivateKey(activationKeyInput, deviceCode);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
    }

    const latestLicense = getActiveLicense(deviceCode);
    const localUid = `offline_${deviceCode.replace(/[^A-Z0-9]/g, '')}`;
    const offlineProfile: UserProfile = {
      uid: localUid,
      loginId: deviceCode,
      name: cleanName,
      mobile: cleanMobile,
      level,
      stream: effectiveStream,
      plan: latestLicense.isActive ? 'paid' : 'free',
      role: 'student',
      approvalStatus: 'approved',
      isOfflineLocal: true,
      deviceCode,
      planExpiresAt: latestLicense.expiresAt ?? undefined,
    };

    const saved = saveOfflineProfile(offlineProfile);
    onOfflineStudentStarted(saved);
  };

  const handleStudentRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = name.trim();
    const cleanMobile = mobile.trim();

    if (cleanName.length < 2 || cleanName.length > 80) {
      setErrorMsg('कृपया किमान २ अक्षरांचे पूर्ण नाव प्रविष्ट करा.');
      return;
    }
    if (!validateMobile(cleanMobile)) {
      setErrorMsg('कृपया १० अंकी वैध मोबाईल नंबर प्रविष्ट करा.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('पासवर्ड किमान ६ अक्षरांचा असावा.');
      return;
    }

    setLoading(true);
    try {
      const assignedLoginId = generateStudentLoginId();
      const syntheticEmail = loginIdToAuthEmail(assignedLoginId);
      const cred = await createUserWithEmailAndPassword(auth, syntheticEmail, password);

      const newProfile: UserProfile = {
        uid: cred.user.uid,
        loginId: assignedLoginId,
        name: cleanName,
        mobile: cleanMobile,
        level,
        stream: effectiveStream,
        plan: existingLicense.isActive ? 'paid' : 'free',
        role: 'student',
        approvalStatus: 'pending',
        deviceCode,
        planExpiresAt: existingLicense.expiresAt ?? undefined,
      };

      try {
        await setDoc(doc(db, 'users', cred.user.uid), {
          ...newProfile,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setRegisteredReceipt(newProfile);
        onProfileSaved(newProfile);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${cred.user.uid}`);
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/weak-password') {
        setErrorMsg('कृपया अधिक मजबूत पासवर्ड (किमान ६ अक्षरे) निवडा.');
      } else {
        setErrorMsg('ऑनलाईन नोंदणीसाठी इंटरनेट आवश्यक आहे. ऑफलाईन अभ्यासासाठी पहिला टॅब वापरा.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleStudentLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanId = loginIdInput.trim().toUpperCase();
    if (!/^TET[0-9]{5}$/.test(cleanId)) {
      setErrorMsg('कृपया तुमचा वैध User ID (उदा. TET48291) टाका.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('कृपया तुमचा पासवर्ड टाका.');
      return;
    }

    setLoading(true);
    try {
      const syntheticEmail = loginIdToAuthEmail(cleanId);
      await signInWithEmailAndPassword(auth, syntheticEmail, password);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (
        code === 'auth/invalid-credential' ||
        code === 'auth/user-not-found' ||
        code === 'auth/wrong-password'
      ) {
        setErrorMsg('User ID किंवा पासवर्ड चुकीचा आहे.');
      } else {
        setErrorMsg('लॉगिन करताना अडचण आली. इंटरनेट तपासा किंवा ऑफलाईन प्रवेश वापरा.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAdminEmailPasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const email = adminEmail.trim();
    if (!email || !email.includes('@')) {
      setErrorMsg('कृपया वैध Admin Email टाका.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('कृपया पासवर्ड टाका.');
      return;
    }

    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch {
      setErrorMsg('Admin Email किंवा पासवर्ड चुकीचा आहे.');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminGoogleSignIn = async () => {
    setErrorMsg('');
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code !== 'auth/popup-closed-by-user') {
        setErrorMsg('Google Email लॉगिन करताना अडचण आली. इंटरनेट व पॉप-अप तपासा.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleUnlockOfflineKeygen = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (verifyOfflineAdminPin(adminPin)) {
      setOfflineKeygenUnlocked(true);
      setAdminPin('');
    } else {
      setErrorMsg('Admission PIN चुकीचा आहे.');
    }
  };

  const handleCompleteAdminProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingGoogleUser) return;
    setErrorMsg('');

    const cleanName = name.trim();
    const cleanMobile = mobile.trim();
    if (cleanName.length < 2) {
      setErrorMsg('कृपया पूर्ण नाव प्रविष्ट करा.');
      return;
    }
    if (!validateMobile(cleanMobile)) {
      setErrorMsg('कृपया १० अंकी वैध मोबाईल नंबर प्रविष्ट करा.');
      return;
    }

    const isAdminUser =
      pendingGoogleUser.email === BOOTSTRAPPED_ADMIN_EMAIL &&
      pendingGoogleUser.emailVerified;

    if (!isAdminUser) {
      setErrorMsg('फक्त अधिकृत Admin Email खात्यास येथे प्रवेश आहे.');
      return;
    }

    setLoading(true);
    const adminProfile: UserProfile = {
      uid: pendingGoogleUser.uid,
      loginId: 'ADMIN',
      name: cleanName,
      mobile: cleanMobile,
      level: 'primary',
      stream: 'none',
      plan: 'paid',
      role: 'admin',
      approvalStatus: 'approved',
    };

    try {
      await setDoc(doc(db, 'users', pendingGoogleUser.uid), {
        ...adminProfile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      onProfileSaved(adminProfile);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${pendingGoogleUser.uid}`);
    } finally {
      setLoading(false);
    }
  };

  const handleCopyId = (id: string) => {
    void navigator.clipboard?.writeText(id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  const scrollToForm = (targetMode: AuthMode) => {
    setMode(targetMode);
    setErrorMsg('');
    document.getElementById('auth-card')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col">
      {/* Compact Sticky Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 pt-safe">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-4">
          <a
            href="#top"
            className="text-lg sm:text-xl font-bold tracking-tight text-indigo-800 whitespace-nowrap shrink-0"
          >
            महा-TET अभ्यासिका
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#syllabus" className="hover:text-indigo-700 transition-colors whitespace-nowrap shrink-0">
              अभ्यासक्रम
            </a>
            <a href="#plans" className="hover:text-indigo-700 transition-colors whitespace-nowrap shrink-0">
              प्लॅन (₹४९९ / ४ महिने)
            </a>
            <button
              type="button"
              onClick={() => scrollToForm('admin_login')}
              className="hover:text-indigo-700 transition-colors whitespace-nowrap shrink-0"
            >
              ॲडमिशन / Key जनरेटर
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact={true} />
            <button
              type="button"
              onClick={() => scrollToForm('admin_login')}
              className="px-3 py-2 border border-slate-200 text-slate-700 text-xs sm:text-sm font-semibold rounded-xl hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
            >
              Admin
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 lg:py-12 space-y-4">
          <OfflineIndicator />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-stretch">
            {/* Right-first on Mobile for quick thumb onboarding, Left on Desktop */}
            <div className="lg:col-span-6 lg:order-2" id="auth-card">
              <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-7 h-full flex flex-col justify-between">
                {pendingGoogleUser ? (
                  <form onSubmit={handleCompleteAdminProfile} className="space-y-5">
                    <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
                      <div>
                        <h2 className="text-xl font-bold text-slate-900">Admin खाते माहिती पूर्ण करा</h2>
                        <p className="text-sm text-slate-600 mt-0.5">
                          ईमेल: {pendingGoogleUser.email}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={onCancelPendingGoogle}
                        className="text-xs font-semibold text-slate-500 hover:text-slate-800 px-2 py-1 min-h-[36px]"
                      >
                        बाहेर पडा
                      </button>
                    </div>

                    <div className="space-y-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">पूर्ण नाव</label>
                        <input
                          type="text"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Admin नाव"
                          className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm min-h-[44px]"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">मोबाईल नंबर</label>
                        <input
                          type="tel"
                          inputMode="numeric"
                          maxLength={10}
                          value={mobile}
                          onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
                          placeholder="१० अंकी मोबाईल नंबर"
                          className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm tabular-nums min-h-[44px]"
                          required
                        />
                      </div>
                    </div>

                    {errorMsg && (
                      <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-2.5">
                        <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                        <span>{errorMsg}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-3 px-4 bg-indigo-700 text-white font-semibold rounded-xl hover:bg-indigo-800 transition-colors disabled:opacity-60 min-h-[48px]"
                    >
                      {loading ? 'जतन होत आहे...' : 'Admin डॅशबोर्ड उघडा'}
                    </button>
                  </form>
                ) : registeredReceipt ? (
                  <div className="space-y-5 my-auto py-4">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                      <Check className="w-6 h-6" />
                    </div>
                    <div className="space-y-2">
                      <h2 className="text-2xl font-bold text-slate-900">ऑनलाईन नोंदणी यशस्वी!</h2>
                      <p className="text-sm text-slate-600 leading-relaxed">
                        तुमचा Login User ID खाली दिला आहे. कृपया हा ID जतन करा.
                      </p>
                    </div>
                    <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-4 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-indigo-700">तुमचा Student User ID</p>
                        <p className="text-2xl font-mono font-bold text-indigo-950 tracking-wider">
                          {registeredReceipt.loginId}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyId(registeredReceipt.loginId)}
                        className="px-3.5 py-2 rounded-xl bg-white border border-indigo-200 text-indigo-800 text-xs font-bold inline-flex items-center gap-1.5 min-h-[40px]"
                      >
                        <Copy className="w-4 h-4" />
                        <span>{copiedId ? 'कॉपी झाले' : 'कॉपी करा'}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* 3-Tab Mode Switcher */}
                    <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl">
                      <button
                        type="button"
                        onClick={() => {
                          setMode('offline_start');
                          setErrorMsg('');
                        }}
                        className={`py-2 px-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors min-h-[44px] ${
                          mode === 'offline_start'
                            ? 'bg-white text-indigo-800 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        मोबाईल / ऑफलाईन
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMode('student_login');
                          setErrorMsg('');
                        }}
                        className={`py-2 px-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors min-h-[44px] ${
                          mode === 'student_login'
                            ? 'bg-white text-indigo-800 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        ऑनलाईन लॉगिन
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMode('admin_login');
                          setErrorMsg('');
                        }}
                        className={`py-2 px-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors min-h-[44px] ${
                          mode === 'admin_login'
                            ? 'bg-white text-indigo-800 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        ॲडमिशन / Admin
                      </button>
                    </div>

                    {mode === 'offline_start' && (
                      <form onSubmit={handleOfflineStudentStart} className="space-y-4">
                        <div className="bg-indigo-50/80 border border-indigo-200 rounded-xl p-3 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[11px] font-semibold text-indigo-700 flex items-center gap-1">
                              <Smartphone className="w-3.5 h-3.5 shrink-0" />
                              <span>तुमचा Device Request Code (पेमेंटसाठी)</span>
                            </p>
                            <p className="text-sm sm:text-base font-mono font-bold text-indigo-950 tracking-wider">
                              {deviceCode}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={handleCopyDeviceCode}
                            className="px-3 py-1.5 rounded-lg bg-white border border-indigo-200 text-indigo-800 text-xs font-bold inline-flex items-center gap-1 min-h-[38px] shrink-0"
                          >
                            {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{copiedCode ? 'कॉपी' : 'कोड कॉपी'}</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                              पूर्ण नाव
                            </label>
                            <div className="relative">
                              <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                              <input
                                type="text"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="उदा. स्नेहा देशमुख"
                                className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-xl text-sm min-h-[44px]"
                                required
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                              मोबाईल नंबर
                            </label>
                            <div className="relative">
                              <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                              <input
                                type="tel"
                                inputMode="numeric"
                                maxLength={10}
                                value={mobile}
                                onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
                                placeholder="१० अंकी मोबाईल नंबर"
                                className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-xl text-sm tabular-nums min-h-[44px]"
                                required
                              />
                            </div>
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            परीक्षा स्तर निवडा
                          </label>
                          <div className="grid grid-cols-2 gap-2.5">
                            <button
                              type="button"
                              onClick={() => setLevel('primary')}
                              className={`p-3 rounded-xl border text-left transition-colors min-h-[52px] ${
                                level === 'primary'
                                  ? 'border-indigo-700 bg-indigo-50 text-indigo-900'
                                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              <p className="text-sm font-bold">प्राथमिक स्तर</p>
                              <p className="text-xs text-slate-600">पेपर १ (इ. १ ते ५)</p>
                            </button>

                            <button
                              type="button"
                              onClick={() => setLevel('secondary')}
                              className={`p-3 rounded-xl border text-left transition-colors min-h-[52px] ${
                                level === 'secondary'
                                  ? 'border-indigo-700 bg-indigo-50 text-indigo-900'
                                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              <p className="text-sm font-bold">माध्यमिक स्तर</p>
                              <p className="text-xs text-slate-600">पेपर २ (इ. ६ ते ८)</p>
                            </button>
                          </div>
                        </div>

                        {level === 'secondary' && (
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                              माध्यमिक स्तर विषय गट निवडा
                            </label>
                            <div className="grid grid-cols-2 gap-2.5">
                              <button
                                type="button"
                                onClick={() => setStream('science_math')}
                                className={`p-3 rounded-xl border text-left transition-colors min-h-[48px] ${
                                  stream === 'science_math'
                                    ? 'border-indigo-700 bg-indigo-50 text-indigo-900'
                                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                }`}
                              >
                                <p className="text-sm font-bold">विज्ञान + गणित</p>
                                <p className="text-xs text-slate-600">Science & Maths</p>
                              </button>

                              <button
                                type="button"
                                onClick={() => setStream('social_science')}
                                className={`p-3 rounded-xl border text-left transition-colors min-h-[48px] ${
                                  stream === 'social_science'
                                    ? 'border-indigo-700 bg-indigo-50 text-indigo-900'
                                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                }`}
                              >
                                <p className="text-sm font-bold">सामाजिक शास्त्रे</p>
                                <p className="text-xs text-slate-600">इतिहास, भूगोल, ना.शास्त्र</p>
                              </button>
                            </div>
                          </div>
                        )}

                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1">
                          <p className="text-xs font-semibold text-slate-700">
                            उपलब्ध विषय:
                          </p>
                          <p className="text-xs text-slate-600">
                            {previewSubjects.map((s) => s.shortName).join(' · ')}
                          </p>
                        </div>

                        {existingLicense.isActive ? (
                          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                            या डिव्हाइसवर ४ महिन्यांचा PAID PLAN आधीच सक्रिय आहे ({existingLicense.daysRemaining} दिवस शिल्लक).
                          </div>
                        ) : (
                          <div>
                            <button
                              type="button"
                              onClick={() => setShowKeyField((prev) => !prev)}
                              className="text-xs font-bold text-indigo-700 hover:underline inline-flex items-center gap-1.5 min-h-[36px]"
                            >
                              <KeyRound className="w-3.5 h-3.5" />
                              <span>
                                {showKeyField
                                  ? 'Activation Key बॉक्स लपवा'
                                  : 'माझ्याकडे ४ महिन्यांची Activation Key आहे'}
                              </span>
                            </button>

                            {showKeyField && (
                              <input
                                type="text"
                                value={activationKeyInput}
                                onChange={(e) =>
                                  setActivationKeyInput(e.target.value.toUpperCase())
                                }
                                placeholder="MT4M-XXXX-XXXX-XXXX (ऐच्छिक)"
                                maxLength={24}
                                className="mt-1.5 w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-mono uppercase min-h-[44px]"
                              />
                            )}
                          </div>
                        )}

                        {errorMsg && (
                          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-2.5">
                            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                            <span>{errorMsg}</span>
                          </div>
                        )}

                        <button
                          type="submit"
                          className="w-full py-3.5 px-4 bg-indigo-700 text-white font-semibold rounded-xl hover:bg-indigo-800 transition-colors min-h-[48px]"
                        >
                          {existingLicense.isActive || activationKeyInput.trim()
                            ? 'PAID अभ्यास सुरू करा'
                            : 'मोफत अभ्यास सुरू करा (Free Trial)'}
                        </button>

                        <p className="text-[11px] text-slate-500 text-center">
                          सुरुवातीला १ विषय व १ नमुना चाचणी मोफत · संपूर्ण ४ महिने अनलॉक: ₹४९९
                        </p>
                      </form>
                    )}

                    {mode === 'student_login' && (
                      <div className="space-y-4">
                        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                          <button
                            type="button"
                            onClick={() => {
                              setOnlineStudentAction('login');
                              setErrorMsg('');
                            }}
                            className={`flex-1 py-2 text-xs font-semibold rounded-lg min-h-[38px] ${
                              onlineStudentAction === 'login'
                                ? 'bg-white text-indigo-800 shadow-sm'
                                : 'text-slate-600'
                            }`}
                          >
                            User ID लॉगिन
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOnlineStudentAction('register');
                              setErrorMsg('');
                            }}
                            className={`flex-1 py-2 text-xs font-semibold rounded-lg min-h-[38px] ${
                              onlineStudentAction === 'register'
                                ? 'bg-white text-indigo-800 shadow-sm'
                                : 'text-slate-600'
                            }`}
                          >
                            नवीन ऑनलाईन नोंदणी
                          </button>
                        </div>

                        {onlineStudentAction === 'login' ? (
                          <form onSubmit={handleStudentLogin} className="space-y-4">
                            <div>
                              <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Student User ID
                              </label>
                              <div className="relative">
                                <IdCard className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                <input
                                  type="text"
                                  value={loginIdInput}
                                  onChange={(e) => setLoginIdInput(e.target.value.toUpperCase())}
                                  placeholder="उदा. TET48291"
                                  maxLength={12}
                                  className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl text-sm font-mono uppercase min-h-[44px]"
                                  required
                                />
                              </div>
                            </div>

                            <div>
                              <label className="block text-xs font-semibold text-slate-700 mb-1">
                                पासवर्ड
                              </label>
                              <div className="relative">
                                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                <input
                                  type="password"
                                  value={password}
                                  onChange={(e) => setPassword(e.target.value)}
                                  placeholder="नोंदणीवेळी टाकलेला पासवर्ड"
                                  className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl text-sm min-h-[44px]"
                                  required
                                />
                              </div>
                            </div>

                            {errorMsg && (
                              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-2.5">
                                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                                <span>{errorMsg}</span>
                              </div>
                            )}

                            <button
                              type="submit"
                              disabled={loading}
                              className="w-full py-3 px-4 bg-indigo-700 text-white font-semibold rounded-xl hover:bg-indigo-800 transition-colors disabled:opacity-60 min-h-[48px]"
                            >
                              {loading ? 'तपासणी सुरू आहे...' : 'User ID ने लॉगिन करा'}
                            </button>
                          </form>
                        ) : (
                          <form onSubmit={handleStudentRegister} className="space-y-3.5">
                            <input
                              type="text"
                              value={name}
                              onChange={(e) => setName(e.target.value)}
                              placeholder="पूर्ण नाव"
                              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm min-h-[44px]"
                              required
                            />
                            <input
                              type="tel"
                              inputMode="numeric"
                              maxLength={10}
                              value={mobile}
                              onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
                              placeholder="१० अंकी मोबाईल नंबर"
                              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm tabular-nums min-h-[44px]"
                              required
                            />
                            <input
                              type="password"
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              placeholder="पासवर्ड (किमान ६ अक्षरे)"
                              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm min-h-[44px]"
                              required
                            />

                            {errorMsg && (
                              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2">
                                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                                <span>{errorMsg}</span>
                              </div>
                            )}

                            <button
                              type="submit"
                              disabled={loading}
                              className="w-full py-3 px-4 bg-indigo-700 text-white font-semibold rounded-xl hover:bg-indigo-800 transition-colors disabled:opacity-60 min-h-[48px]"
                            >
                              {loading ? 'नोंदणी सुरू आहे...' : 'ऑनलाईन नोंदणी करा'}
                            </button>
                          </form>
                        )}
                      </div>
                    )}

                    {mode === 'admin_login' && (
                      <div className="space-y-4 py-1">
                        {/* Offline Key Generator PIN Access */}
                        {offlineKeygenUnlocked ? (
                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-emerald-700">
                                ऑफलाईन ॲडमिशन Key जनरेटर सुरू
                              </span>
                              <button
                                type="button"
                                onClick={() => setOfflineKeygenUnlocked(false)}
                                className="text-xs font-semibold text-slate-600 hover:text-slate-900"
                              >
                                बंद करा
                              </button>
                            </div>
                            <ActivationKeyGeneratorPanel allowPinConfig={false} />
                          </div>
                        ) : (
                          <>
                            <form
                              onSubmit={handleUnlockOfflineKeygen}
                              className="bg-amber-50/70 border border-amber-200 rounded-xl p-3.5 space-y-2.5"
                            >
                              <p className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
                                <KeyRound className="w-4 h-4 text-amber-700" />
                                <span>ऑफलाईन ॲडमिशन Key जनरेटर (PIN द्वारे)</span>
                              </p>
                              <div className="flex gap-2">
                                <input
                                  type="password"
                                  value={adminPin}
                                  onChange={(e) => setAdminPin(e.target.value)}
                                  placeholder="Admission PIN टाका"
                                  className="flex-1 px-3 py-2 bg-white border border-amber-300 rounded-xl text-sm min-h-[42px]"
                                  required
                                />
                                <button
                                  type="submit"
                                  className="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 min-h-[42px] whitespace-nowrap"
                                >
                                  उघडा
                                </button>
                              </div>
                            </form>

                            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-1">
                              <p className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                                <Shield className="w-4 h-4 text-indigo-700" />
                                <span>ऑनलाईन Admin पोर्टल (Firebase Login)</span>
                              </p>
                              <p className="text-xs text-slate-600">
                                प्रश्न Excel मधून Import/Export व विद्यार्थी व्यवस्थापनासाठी लॉगिन करा.
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={handleAdminGoogleSignIn}
                              disabled={loading}
                              className="w-full py-3 px-4 bg-indigo-700 text-white font-semibold text-sm rounded-xl hover:bg-indigo-800 transition-colors flex items-center justify-center gap-2.5 min-h-[48px]"
                            >
                              <Mail className="w-4 h-4" />
                              <span>Google Email ने Admin लॉगिन करा</span>
                            </button>

                            <form onSubmit={handleAdminEmailPasswordLogin} className="space-y-3">
                              <input
                                type="email"
                                value={adminEmail}
                                onChange={(e) => setAdminEmail(e.target.value)}
                                placeholder="Admin Email"
                                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm min-h-[44px]"
                                required
                              />
                              <input
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="Admin पासवर्ड"
                                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm min-h-[44px]"
                                required
                              />

                              {errorMsg && (
                                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-2.5">
                                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                                  <span>{errorMsg}</span>
                                </div>
                              )}

                              <button
                                type="submit"
                                disabled={loading}
                                className="w-full py-2.5 px-4 border border-slate-300 text-slate-800 font-semibold text-sm rounded-xl hover:bg-slate-50 transition-colors min-h-[44px]"
                              >
                                Email ने लॉगिन करा
                              </button>
                            </form>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Left Column on Desktop, Second on Mobile */}
            <div className="lg:col-span-6 lg:order-1 flex flex-col justify-between space-y-6">
              <div className="space-y-3">
                <p className="text-sm font-semibold text-indigo-700">
                  महाराष्ट्र शिक्षक पात्रता परीक्षा · पेपर १ व पेपर २ · ऑफलाईन APK
                </p>
                <h1 className="text-2xl sm:text-4xl lg:text-[42px] font-bold text-slate-900 leading-[1.2]">
                  इंटरनेटशिवाय संपूर्ण MAHA-TET अभ्यास व मॉक टेस्ट
                </h1>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
                  एकदा App इंस्टॉल केल्यावर सर्व १०,५००+ प्रश्न, सविस्तर मराठी नोट्स आणि पेपर १ व पेपर २ च्या मॉक टेस्ट ऑफलाईन चालतात. ₹४९९ पेमेंट करून ४ महिन्यांची Activation Key मिळवा.
                </p>
              </div>

              <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 aspect-[16/9]">
                <img
                  src="/src/assets/images/tet_hero_study_1797007252431.jpg"
                  alt="महा-TET परीक्षेची तयारी करणारा विद्यार्थी अभ्यास टेबल"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900/75 via-slate-900/20 to-transparent flex items-end p-5">
                  <div className="flex items-center gap-3 text-white">
                    <img
                      src="/src/assets/images/tet_academic_emblem_1797007253547.jpg"
                      alt="अभ्यासिका मानचिन्ह"
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 rounded-xl object-cover bg-white p-0.5 shrink-0"
                    />
                    <div>
                      <p className="text-sm font-bold">१००% ऑफलाईन अभ्यास व चाचण्या</p>
                      <p className="text-xs text-slate-200">
                        ४ महिने वैधता · पेपर १ व पेपर २ · विषयनिहाय नोट्स व उत्तरसूची
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 pt-1">
                <div className="bg-white border border-slate-200 rounded-xl p-3.5">
                  <p className="text-lg font-bold text-indigo-700 tabular-nums">१०,५००+</p>
                  <p className="text-xs text-slate-600 mt-0.5">ऑफलाईन MCQ प्रश्न</p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-3.5">
                  <p className="text-lg font-bold text-slate-900 tabular-nums">१८० संच</p>
                  <p className="text-xs text-slate-600 mt-0.5">पेपर १ व २ मॉक टेस्ट</p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-3.5">
                  <p className="text-lg font-bold text-amber-600 tabular-nums">₹४९९</p>
                  <p className="text-xs text-slate-600 mt-0.5">४ महिने (१२० दिवस)</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Curriculum & Plans Sections */}
        <section id="syllabus" className="border-t border-slate-200 bg-white py-10 sm:py-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="max-w-2xl">
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
                निवडलेल्या स्तरानुसार अभ्यासक्रम
              </h2>
              <p className="text-sm sm:text-base text-slate-600 mt-1.5">
                तुम्ही निवडलेला स्तर व विषय गट थेट तुमच्या मोबाईल डॅशबोर्डवर उपलब्ध होतो.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="border border-slate-200 rounded-2xl p-5 space-y-2.5">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold text-slate-900">प्राथमिक स्तर (पेपर १)</h3>
                <p className="text-sm text-slate-600">
                  बालमानसशास्त्र व अध्यापनशास्त्र, मराठी, इंग्रजी, गणित (प्राथमिक) व परिसर अभ्यास.
                </p>
              </div>

              <div className="border border-slate-200 rounded-2xl p-5 space-y-2.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                  <BookOpen className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold text-slate-900">माध्यमिक · विज्ञान + गणित</h3>
                <p className="text-sm text-slate-600">
                  बालमानसशास्त्र, मराठी, इंग्रजी, माध्यमिक गणित (बीजगणित व भूमिती) आणि सामान्य विज्ञान.
                </p>
              </div>

              <div className="border border-slate-200 rounded-2xl p-5 space-y-2.5">
                <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
                  <BookOpen className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold text-slate-900">माध्यमिक · सामाजिक शास्त्रे</h3>
                <p className="text-sm text-slate-600">
                  बालमानसशास्त्र, मराठी, इंग्रजी आणि इतिहास, भूगोल व नागरिकशास्त्र (सामाजिक शास्त्रे).
                </p>
              </div>
            </div>
          </div>
        </section>

        <section id="plans" className="border-t border-slate-200 bg-[#F8FAFC] py-10 sm:py-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="max-w-2xl">
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
                FREE आणि PAID (४ महिने) प्लॅन तुलना
              </h2>
              <p className="text-sm sm:text-base text-slate-600 mt-1.5">
                सुरुवातीस मोफत अनुभव घ्या किंवा ₹४९९ Activation Key द्वारे ४ महिन्यांसाठी सर्व विषय अनलॉक करा.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                <div className="flex items-baseline justify-between">
                  <h3 className="text-xl font-bold text-slate-900">FREE PLAN (मोफत)</h3>
                  <span className="text-lg font-bold text-slate-700 tabular-nums">₹०</span>
                </div>
                <ul className="space-y-2.5 text-sm text-slate-700">
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>फक्त १ विषय (बालमानसशास्त्र) व १ चॅप्टर मोफत</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>१ नमुना सराव मॉक टेस्ट ऑफलाईन</span>
                  </li>
                </ul>
              </div>

              <div className="bg-white border-2 border-indigo-600 rounded-2xl p-6 space-y-4">
                <div className="flex items-baseline justify-between gap-2 flex-wrap">
                  <h3 className="text-xl font-bold text-indigo-800">PAID PLAN (संपूर्ण अभ्यास)</h3>
                  <span className="text-lg font-bold text-indigo-700 tabular-nums">
                    {PLAN_PRICE_LABEL}
                  </span>
                </div>
                <ul className="space-y-2.5 text-sm text-slate-700">
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-indigo-700 shrink-0" />
                    <span>सर्व निवडलेले विषय, सविस्तर नोट्स व सर्व चॅप्टर्स अनलॉक</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-indigo-700 shrink-0" />
                    <span>पेपर १ व २ च्या सर्व विषयनिहाय व १५०-गुणांच्या मॉक टेस्ट</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-indigo-700 shrink-0" />
                    <span>पेमेंट केल्यानंतर Activation Key द्वारे ४ महिने (१२० दिवस) ऑफलाईन प्रवेश</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
