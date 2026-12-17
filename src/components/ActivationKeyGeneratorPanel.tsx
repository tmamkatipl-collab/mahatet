import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  History,
  KeyRound,
  Lock,
  MessageSquareShare,
} from 'lucide-react';
import {
  formatMarathiDate,
  generateActivationKey,
  normalizeDeviceCode,
  setOfflineAdminPin,
  SUBSCRIPTION_FEE_INR,
  SUBSCRIPTION_MONTHS,
} from '../lib/activationKey';
import { adminSyncGeneratedKey } from '../lib/backend';
import {
  GeneratedKeyRecord,
  loadGeneratedKeysHistory,
  saveGeneratedKeyRecord,
} from '../lib/offlineStorage';

interface ActivationKeyGeneratorPanelProps {
  allowPinConfig?: boolean;
}

export const ActivationKeyGeneratorPanel: React.FC<ActivationKeyGeneratorPanelProps> = ({
  allowPinConfig = false,
}) => {
  const [deviceCodeInput, setDeviceCodeInput] = useState('');
  const [studentName, setStudentName] = useState('');
  const [mobile, setMobile] = useState('');
  const [months, setMonths] = useState<number>(SUBSCRIPTION_MONTHS);
  const [generatedKey, setGeneratedKey] = useState('');
  const [generatedForDevice, setGeneratedForDevice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedType, setCopiedType] = useState<'key' | 'msg' | null>(null);
  const [history, setHistory] = useState<GeneratedKeyRecord[]>(() =>
    loadGeneratedKeysHistory()
  );

  // Optional Admission PIN update (visible only inside logged-in AdminDashboard)
  const [newPin, setNewPin] = useState('');
  const [pinSavedMsg, setPinSavedMsg] = useState('');

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setGeneratedKey('');

    const normalized = normalizeDeviceCode(deviceCodeInput);
    if (!normalized) {
      setErrorMsg(
        'कृपया विद्यार्थ्याचा वैध ८-अक्षरी Device Request Code (उदा. TET-ABCD-EFGH) टाका.'
      );
      return;
    }

    try {
      const key = generateActivationKey(normalized, months);
      setGeneratedKey(key);
      setGeneratedForDevice(normalized);

      const rec: GeneratedKeyRecord = {
        id: `gk_${Date.now()}`,
        deviceCode: normalized,
        studentName: studentName.trim() || 'विद्यार्थी',
        mobile: mobile.trim(),
        key,
        months,
        feeInr: months === 4 ? SUBSCRIPTION_FEE_INR : months * 125,
        createdAt: Date.now(),
      };
      setHistory(saveGeneratedKeyRecord(rec));
      void adminSyncGeneratedKey(rec);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Activation Key तयार करताना त्रुटी आली.'
      );
    }
  };

  const buildStudentMessage = (key: string, sName: string, validMonths: number) => {
    const cleanName = sName.trim() || 'विद्यार्थी';
    const days = validMonths * 30;
    return `नमस्कार ${cleanName},\nमहा-TET अभ्यासिका App साठी तुमचे ₹${
      validMonths === 4 ? SUBSCRIPTION_FEE_INR : validMonths * 125
    } पेमेंट प्राप्त झाले आहे.\n\nतुमची ${validMonths} महिन्यांची (${days} दिवस) Activation Key:\n${key}\n\nApp मधील "PAID सक्रिय करा" बटनावर क्लिक करून ही Key टाका. तुमचे सर्व विषय व मॉक टेस्ट ऑफलाईन अनलॉक होतील.`;
  };

  const handleCopy = (text: string, type: 'key' | 'msg') => {
    void navigator.clipboard?.writeText(text);
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 2000);
  };

  const handleSavePin = (e: React.FormEvent) => {
    e.preventDefault();
    setPinSavedMsg('');
    if (setOfflineAdminPin(newPin)) {
      setPinSavedMsg('ऑफलाईन Admission PIN यशस्वीरित्या अद्ययावत झाला.');
      setNewPin('');
    } else {
      setPinSavedMsg('PIN किमान ४ अक्षरे किंवा अंकांचा असावा.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Generator Form */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-indigo-700" />
              <span>Activation Key जनरेटर (₹४९९ · ४ महिने)</span>
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              विद्यार्थ्याने ₹४९९ पेमेंट केल्यानंतर त्याचा <strong>Device Request Code</strong> खाली टाका. तयार झालेली Key फक्त त्याच मोबाईलवर ४ महिन्यांसाठी (१२० दिवस) काम करेल.
            </p>
          </div>

          <form onSubmit={handleGenerate} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                विद्यार्थ्याचा Device Request Code *
              </label>
              <input
                type="text"
                value={deviceCodeInput}
                onChange={(e) => setDeviceCodeInput(e.target.value.toUpperCase())}
                placeholder="उदा. TET-ABCD-EFGH"
                maxLength={16}
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-mono uppercase tracking-wider min-h-[44px]"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  विद्यार्थ्याचे नाव (नोंदीसाठी)
                </label>
                <input
                  type="text"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="उदा. स्नेहा पाटील"
                  maxLength={60}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm min-h-[44px]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  मोबाईल नंबर (ऐच्छिक)
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
                  placeholder="१० अंकी नंबर"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm tabular-nums min-h-[44px]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                वैधता कालावधी
              </label>
              <select
                value={months}
                onChange={(e) => setMonths(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm bg-white min-h-[44px]"
              >
                <option value={4}>४ महिने (१२० दिवस) — ₹४९९ (मानक प्लॅन)</option>
                <option value={6}>६ महिने (१८० दिवस)</option>
                <option value={12}>१२ महिने (३६० दिवस)</option>
                <option value={1}>१ महिना (३० दिवस)</option>
              </select>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              className="w-full py-3 px-4 bg-indigo-700 text-white text-sm font-semibold rounded-xl hover:bg-indigo-800 transition-colors min-h-[48px]"
            >
              Activation Key तयार करा
            </button>
          </form>

          {generatedKey && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-emerald-800 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Key तयार झाली ({generatedForDevice})</span>
                </span>
                <span className="text-xs font-semibold text-emerald-700 tabular-nums">
                  {months} महिने ({months * 30} दिवस)
                </span>
              </div>

              <p className="text-xl sm:text-2xl font-mono font-bold text-slate-900 tracking-wider bg-white border border-emerald-200 rounded-xl px-3.5 py-2.5 text-center select-all">
                {generatedKey}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleCopy(generatedKey, 'key')}
                  className="py-2.5 px-3 rounded-xl bg-white border border-emerald-300 text-emerald-900 text-xs font-bold inline-flex items-center justify-center gap-1.5 min-h-[44px]"
                >
                  {copiedType === 'key' ? (
                    <Check className="w-4 h-4" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                  <span>{copiedType === 'key' ? 'Key कॉपी झाली' : 'फक्त Key कॉपी करा'}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    handleCopy(buildStudentMessage(generatedKey, studentName, months), 'msg')
                  }
                  className="py-2.5 px-3 rounded-xl bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-emerald-800 min-h-[44px]"
                >
                  {copiedType === 'msg' ? (
                    <Check className="w-4 h-4" />
                  ) : (
                    <MessageSquareShare className="w-4 h-4" />
                  )}
                  <span>
                    {copiedType === 'msg'
                      ? 'संदेश कॉपी झाला'
                      : 'WhatsApp संदेश कॉपी करा'}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right: History & Optional PIN Settings */}
        <div className="lg:col-span-6 space-y-5">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <History className="w-4 h-4 text-indigo-700" />
                <span>नुकत्याच तयार केलेल्या Keys ({history.length})</span>
              </h3>
            </div>

            {history.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                अद्याप एकही Activation Key तयार केलेली नाही.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className="border border-slate-200 rounded-xl p-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">
                        {item.studentName}
                        {item.mobile ? ` · ${item.mobile}` : ''}
                      </p>
                      <p className="text-xs font-mono text-indigo-700 font-semibold">
                        {item.key}
                      </p>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        कोड: {item.deviceCode} · {item.months} महिने ·{' '}
                        {formatMarathiDate(item.createdAt)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(item.key, 'key')}
                      className="px-3 py-2 rounded-lg border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 shrink-0 min-h-[38px]"
                    >
                      कॉपी
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {allowPinConfig && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Lock className="w-4 h-4 text-slate-700" />
                <span>ऑफलाईन Admission PIN सेट करा</span>
              </h3>
              <p className="text-xs text-slate-600">
                इंटरनेट नसतानाही लॉगिन स्क्रीनवरील Admin विभागातून Key जनरेटर उघडण्यासाठी तुमचा गुप्त PIN सेट करू शकता.
              </p>
              <form onSubmit={handleSavePin} className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="password"
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value)}
                  placeholder="नवीन गुप्त PIN (किमान ४ अक्षरे)"
                  minLength={4}
                  className="flex-1 px-3.5 py-2 border border-slate-300 rounded-xl text-sm min-h-[44px]"
                  required
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 min-h-[44px] whitespace-nowrap"
                >
                  PIN जतन करा
                </button>
              </form>
              {pinSavedMsg && (
                <p className="text-xs font-semibold text-emerald-700">{pinSavedMsg}</p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
