import React, { useState } from 'react';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  KeyRound,
  MessageSquareShare,
  Smartphone,
  X,
} from 'lucide-react';
import {
  formatMarathiDate,
  getActiveLicense,
  getOrCreateDeviceCode,
  PLAN_PRICE_LABEL,
  SUBSCRIPTION_DAYS,
  SUBSCRIPTION_FEE_INR,
  verifyAndActivateKey,
} from '../lib/activationKey';
import {
  buildNormalizedUserPayload,
  db,
  isLegacyUserDoc,
} from '../lib/firebase';
import { saveOfflineProfile } from '../lib/offlineStorage';
import { UserProfile } from '../types';

interface PlanUpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile;
  onUpgraded: (updated: UserProfile) => void;
}

export const PlanUpgradeModal: React.FC<PlanUpgradeModalProps> = ({
  isOpen,
  onClose,
  user,
  onUpgraded,
}) => {
  const [activationKeyInput, setActivationKeyInput] = useState('');
  const [activating, setActivating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedType, setCopiedType] = useState<'code' | 'msg' | null>(null);
  const [activatedExpiry, setActivatedExpiry] = useState<number | null>(null);

  if (!isOpen) return null;

  const deviceCode = user.deviceCode || getOrCreateDeviceCode();
  const licenseStatus = getActiveLicense(deviceCode);

  const handleCopy = (text: string, type: 'code' | 'msg') => {
    void navigator.clipboard?.writeText(text);
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 2000);
  };

  const paymentShareMessage = `नमस्कार ॲडमिशन टीम,\nमी "महा-TET अभ्यासिका" App साठी ₹${SUBSCRIPTION_FEE_INR} (४ महिने / ${SUBSCRIPTION_DAYS} दिवस) पेमेंट केले आहे.\n\nविद्यार्थ्याचे नाव: ${user.name}\nमोबाईल: ${user.mobile}\nDevice Request Code: ${deviceCode}\n\nकृपया मला माझी ४ महिन्यांची Activation Key पाठवा.`;

  const handleActivateWithKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setActivating(true);

    try {
      const result = verifyAndActivateKey(activationKeyInput, deviceCode);
      if (!result.ok) {
        setErrorMsg(result.error);
        return;
      }

      const updatedProfile: UserProfile = {
        ...user,
        plan: 'paid',
        deviceCode,
        planExpiresAt: result.license.expiresAt,
      };

      if (user.isOfflineLocal) {
        saveOfflineProfile(updatedProfile);
      } else {
        // Best-effort Firestore sync when online
        try {
          if (isLegacyUserDoc(user)) {
            const normalized = buildNormalizedUserPayload(user, user.uid, {
              plan: 'paid',
            });
            await setDoc(doc(db, 'users', user.uid), {
              ...normalized,
              deviceCode,
              planExpiresAt: result.license.expiresAt,
            });
          } else {
            await updateDoc(doc(db, 'users', user.uid), {
              plan: 'paid',
              deviceCode,
              planExpiresAt: result.license.expiresAt,
              updatedAt: serverTimestamp(),
            });
          }
        } catch {
          // Local offline license stays valid even if network is unavailable
        }
      }

      setActivatedExpiry(result.license.expiresAt);
      onUpgraded(updatedProfile);
    } finally {
      setActivating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl border border-slate-200 max-h-[92vh] overflow-y-auto p-5 sm:p-6 space-y-5 pb-safe">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <Crown className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                PAID PLAN सक्रिय करा ({PLAN_PRICE_LABEL})
              </h2>
              <p className="text-xs text-slate-500">
                सर्व विषय, सर्व चॅप्टर्स आणि सर्व ऑफलाईन मॉक टेस्ट्स अनलॉक करा
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-11 h-11 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 shrink-0"
            aria-label="बंद करा"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {activatedExpiry ? (
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 space-y-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <div className="space-y-1">
              <h3 className="text-xl font-bold text-slate-900">
                PAID PLAN सक्रिय झाला!
              </h3>
              <p className="text-sm text-emerald-800 font-semibold">
                वैधता: {formatMarathiDate(activatedExpiry)} पर्यंत (४ महिने / १२० दिवस)
              </p>
              <p className="text-xs text-slate-600 pt-1">
                आता सर्व विषय, अभ्यास नोट्स आणि सर्व मॉक टेस्ट्स इंटरनेटशिवाय वापरता येतील.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setActivatedExpiry(null);
                onClose();
              }}
              className="w-full py-3 px-4 rounded-xl bg-indigo-700 text-white text-sm font-semibold hover:bg-indigo-800 min-h-[48px]"
            >
              अभ्यास सुरू करा
            </button>
          </div>
        ) : (
          <>
            {licenseStatus.isExpired && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">
                तुमची मागील ४ महिन्यांची वैधता संपली आहे. पुढे सुरू ठेवण्यासाठी ₹४९९ पेमेंट करून नवीन Activation Key टाका.
              </div>
            )}

            {/* Step 1: Payment & Request Code */}
            <div className="bg-indigo-50/70 border border-indigo-200 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
                  <Smartphone className="w-4 h-4 text-indigo-700" />
                  <span>पायरी १: ₹४९९ पेमेंट करा व हा कोड पाठवा</span>
                </p>
                <span className="text-sm font-bold text-indigo-800 tabular-nums">
                  ₹४९९ / ४ महिने
                </span>
              </div>

              <div className="bg-white border border-indigo-200 rounded-xl p-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold text-slate-500">
                    तुमचा Device Request Code
                  </p>
                  <p className="text-lg font-mono font-bold text-indigo-950 tracking-wider">
                    {deviceCode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(deviceCode, 'code')}
                  className="px-3 py-2 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-bold inline-flex items-center gap-1.5 min-h-[40px] shrink-0"
                >
                  {copiedType === 'code' ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedType === 'code' ? 'कॉपी झाले' : 'कोड कॉपी'}</span>
                </button>
              </div>

              <ol className="text-xs text-slate-700 space-y-1 list-decimal list-inside">
                <li>Admission विभागाकडे ₹४९९ शुल्क भरा (४ महिन्यांसाठी वैध).</li>
                <li>पेमेंट झाल्यावर वरील Request Code Admission कडे पाठवा.</li>
                <li>Admission तुम्हाला तुमच्या फोनसाठी Activation Key पाठवेल.</li>
              </ol>

              <button
                type="button"
                onClick={() => handleCopy(paymentShareMessage, 'msg')}
                className="w-full py-2.5 px-3 rounded-xl bg-white border border-indigo-200 text-indigo-800 text-xs font-bold inline-flex items-center justify-center gap-2 hover:bg-indigo-50 min-h-[42px]"
              >
                {copiedType === 'msg' ? (
                  <Check className="w-4 h-4" />
                ) : (
                  <MessageSquareShare className="w-4 h-4" />
                )}
                <span>
                  {copiedType === 'msg'
                    ? 'Admission संदेश कॉपी झाला'
                    : 'Admission ला पाठवण्यासाठी संदेश कॉपी करा'}
                </span>
              </button>
            </div>

            {/* Step 2: Enter Activation Key */}
            <form onSubmit={handleActivateWithKey} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5 flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4 text-amber-600" />
                  <span>पायरी २: Admission कडून मिळालेली Activation Key टाका</span>
                </label>
                <input
                  type="text"
                  value={activationKeyInput}
                  onChange={(e) => setActivationKeyInput(e.target.value.toUpperCase())}
                  placeholder="MT4M-XXXX-XXXX-XXXX"
                  maxLength={24}
                  className="w-full px-3.5 py-3 border border-slate-300 rounded-xl text-base font-mono uppercase tracking-wider min-h-[48px]"
                  required
                />
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-3 rounded-xl border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50 min-h-[48px]"
                >
                  नंतर करू
                </button>
                <button
                  type="submit"
                  disabled={activating}
                  className="flex-1 py-3 px-4 rounded-xl bg-indigo-700 text-white text-sm font-semibold hover:bg-indigo-800 transition-colors disabled:opacity-60 min-h-[48px]"
                >
                  {activating ? 'तपासणी सुरू आहे...' : 'Key तपासून ४ महिने सक्रिय करा'}
                </button>
              </div>
            </form>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-1.5 text-xs text-slate-700">
              <div className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>सर्व निवडलेले विषय, अभ्यास नोट्स व सर्व प्रकरणे अनलॉक</span>
              </div>
              <div className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>पेपर १ व पेपर २ च्या सर्व विषयनिहाय व १५०-गुणांच्या मॉक टेस्ट</span>
              </div>
              <div className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>१००% ऑफलाईन — Activation नंतर इंटरनेटची आवश्यकता नाही</span>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
