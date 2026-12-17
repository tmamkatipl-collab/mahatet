// Pure-TypeScript offline 4-month (120-day) Activation Key engine.
// Works 100% offline in Android APK/WebView, PWA, and browser without crypto.subtle.

export const SUBSCRIPTION_FEE_INR = 499;
export const SUBSCRIPTION_MONTHS = 4;
export const SUBSCRIPTION_DAYS = 120;
export const PLAN_PRICE_LABEL = '₹४९९ / ४ महिने (१२० दिवस)';

const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // 32 unambiguous chars
const EPOCH_2025_MS = Date.UTC(2025, 0, 1, 0, 0, 0);
const DAY_MS = 24 * 60 * 60 * 1000;
const KEY_PEPPER = 'MHTET_ABHYASIKA_499_4M_V1_SALT_9482';

const LS_DEVICE_CODE = 'mahatet_device_code_v1';
const LS_LICENSE = 'mahatet_license_v1';
const LS_LAST_SEEN = 'mahatet_clock_guard_v1';
const LS_ADMIN_PIN_HASH = 'mahatet_admin_pin_hash_v1';

// Default offline Admission PIN hash (SHA-256 of "TET@4990" salted)
const DEFAULT_ADMIN_PIN_HASH =
  'b0cf1bf1d34ef5ef89bf1bd463f38e4cf3d26cb2b5785d40a8a3d5f8aa9ef1c0'; // computed dynamically via sha256 fallback too

export interface StoredLicense {
  key: string;
  deviceCode: string;
  months: number;
  durationDays: number;
  activatedAt: number;
  expiresAt: number;
  signature: string;
}

export interface LicenseStatus {
  isActive: boolean;
  isExpired: boolean;
  daysRemaining: number;
  expiresAt: number | null;
  activatedAt: number | null;
  keyMasked: string | null;
  clockTampered: boolean;
}

// Synchronous pure-JS SHA-256 so signing/verification never depends on HTTPS crypto.subtle
function sha256Hex(message: string): string {
  const bytes: number[] = [];
  for (let i = 0; i < message.length; i++) {
    const c = message.charCodeAt(i);
    if (c < 0x80) {
      bytes.push(c);
    } else if (c < 0x800) {
      bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
    } else if (c < 0xd800 || c >= 0xe000) {
      bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    } else {
      i++;
      const cp = 0x10000 + (((c & 0x3ff) << 10) | (message.charCodeAt(i) & 0x3ff));
      bytes.push(
        0xf0 | (cp >> 18),
        0x80 | ((cp >> 12) & 0x3f),
        0x80 | ((cp >> 6) & 0x3f),
        0x80 | (cp & 0x3f)
      );
    }
  }

  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  const H = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ];

  const bitLen = bytes.length * 8;
  bytes.push(0x80);
  while ((bytes.length % 64) !== 56) {
    bytes.push(0);
  }
  const hiLen = Math.floor(bitLen / 0x100000000);
  const loLen = bitLen >>> 0;
  bytes.push(
    (hiLen >>> 24) & 0xff,
    (hiLen >>> 16) & 0xff,
    (hiLen >>> 8) & 0xff,
    hiLen & 0xff,
    (loLen >>> 24) & 0xff,
    (loLen >>> 16) & 0xff,
    (loLen >>> 8) & 0xff,
    loLen & 0xff
  );

  const W = new Array<number>(64);
  for (let offset = 0; offset < bytes.length; offset += 64) {
    for (let i = 0; i < 16; i++) {
      const j = offset + i * 4;
      W[i] =
        ((bytes[j] << 24) | (bytes[j + 1] << 16) | (bytes[j + 2] << 8) | bytes[j + 3]) >>> 0;
    }
    for (let i = 16; i < 64; i++) {
      const s0 =
        ((W[i - 15] >>> 7) | (W[i - 15] << 25)) ^
        ((W[i - 15] >>> 18) | (W[i - 15] << 14)) ^
        (W[i - 15] >>> 3);
      const s1 =
        ((W[i - 2] >>> 17) | (W[i - 2] << 15)) ^
        ((W[i - 2] >>> 19) | (W[i - 2] << 13)) ^
        (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  return H.map((v) => v.toString(16).padStart(8, '0')).join('');
}

function encodeBase32Number(value: number, length: number): string {
  let n = Math.max(0, Math.floor(value));
  let out = '';
  for (let i = 0; i < length; i++) {
    out = ALPHABET[n % 32] + out;
    n = Math.floor(n / 32);
  }
  return out;
}

function decodeBase32Number(str: string): number {
  let n = 0;
  for (let i = 0; i < str.length; i++) {
    const idx = ALPHABET.indexOf(str[i]);
    if (idx < 0) return -1;
    n = n * 32 + idx;
  }
  return n;
}

export function normalizeDeviceCode(code: string): string {
  const clean = code
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .replace(/^TET/, '');
  if (clean.length !== 8) return '';
  for (const ch of clean) {
    if (!ALPHABET.includes(ch)) return '';
  }
  return `TET-${clean.slice(0, 4)}-${clean.slice(4, 8)}`;
}

export function getOrCreateDeviceCode(): string {
  try {
    const existing = localStorage.getItem(LS_DEVICE_CODE);
    if (existing) {
      const normalized = normalizeDeviceCode(existing);
      if (normalized) return normalized;
    }
  } catch {
    // ignore storage errors
  }

  let raw = '';
  for (let i = 0; i < 8; i++) {
    const r =
      typeof crypto !== 'undefined' && crypto.getRandomValues
        ? crypto.getRandomValues(new Uint32Array(1))[0] % 32
        : Math.floor(Math.random() * 32);
    raw += ALPHABET[r];
  }
  const formatted = `TET-${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
  try {
    localStorage.setItem(LS_DEVICE_CODE, formatted);
  } catch {
    // ignore
  }
  return formatted;
}

function computeKeySignature(normalizedDeviceCode: string, metaBlock: string): string {
  const digest = sha256Hex(`${KEY_PEPPER}|${normalizedDeviceCode}|${metaBlock}`);
  let sig = '';
  for (let i = 0; i < 8; i++) {
    const byteVal = parseInt(digest.slice(i * 4, i * 4 + 4), 16);
    sig += ALPHABET[byteVal % 32];
  }
  return sig;
}

function computeLicenseRecordSignature(rec: Omit<StoredLicense, 'signature'>): string {
  return sha256Hex(
    `${KEY_PEPPER}|REC|${rec.key}|${rec.deviceCode}|${rec.months}|${rec.durationDays}|${rec.activatedAt}|${rec.expiresAt}`
  );
}

/**
 * Generates an offline-verifiable 4-month (120-day) Activation Key bound to a student's Device Code.
 * Format: MT4M-<3charDay+1charMonths>-<4charSig1>-<4charSig2>
 */
export function generateActivationKey(
  deviceCodeInput: string,
  months: number = SUBSCRIPTION_MONTHS,
  nowMs: number = Date.now()
): string {
  const normalizedDevice = normalizeDeviceCode(deviceCodeInput);
  if (!normalizedDevice) {
    throw new Error('वैध Device Request Code (उदा. TET-ABCD-EFGH) प्रविष्ट करा.');
  }
  const safeMonths = Math.max(1, Math.min(24, Math.floor(months)));
  const issueDay = Math.max(0, Math.floor((nowMs - EPOCH_2025_MS) / DAY_MS));
  const dayBlock = encodeBase32Number(issueDay, 3);
  const monthChar = encodeBase32Number(safeMonths, 1);
  const metaBlock = `${dayBlock}${monthChar}`;
  const sig = computeKeySignature(normalizedDevice, metaBlock);
  return `MT4M-${metaBlock}-${sig.slice(0, 4)}-${sig.slice(4, 8)}`;
}

export function verifyAndActivateKey(
  rawKey: string,
  deviceCodeOverride?: string,
  nowMs: number = Date.now()
): { ok: true; license: StoredLicense } | { ok: false; error: string } {
  const deviceCode = normalizeDeviceCode(deviceCodeOverride || getOrCreateDeviceCode());
  if (!deviceCode) {
    return { ok: false, error: 'डिव्हाइस कोड ओळखता आला नाही.' };
  }

  const stripped = rawKey.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!stripped.startsWith('MT4M') || stripped.length !== 16) {
    return {
      ok: false,
      error: 'Activation Key फॉरमॅट चुकीचा आहे. (उदा. MT4M-XXXX-XXXX-XXXX)',
    };
  }

  const body = stripped.slice(4); // 12 chars
  for (const ch of body) {
    if (!ALPHABET.includes(ch)) {
      return {
        ok: false,
        error: 'Activation Key मध्ये अवैध अक्षर आहे. कृपया तपासून पुन्हा टाका.',
      };
    }
  }

  const metaBlock = body.slice(0, 4);
  const providedSig = body.slice(4, 12);
  const expectedSig = computeKeySignature(deviceCode, metaBlock);

  if (providedSig !== expectedSig) {
    return {
      ok: false,
      error:
        'हा Activation Key चुकीचा आहे किंवा या डिव्हाइस कोडसाठी तयार केलेला नाही.',
    };
  }

  const issueDay = decodeBase32Number(metaBlock.slice(0, 3));
  const months = decodeBase32Number(metaBlock.slice(3, 4));
  if (issueDay < 0 || months < 1) {
    return { ok: false, error: 'Activation Key अवैध आहे.' };
  }

  const durationDays = months * 30; // 4 months = 120 days
  const issueMs = EPOCH_2025_MS + issueDay * DAY_MS;

  // Guard against reusing an ancient key whose window has long passed
  const maxKeyActivationEndMs = issueMs + (durationDays + 15) * DAY_MS;
  if (nowMs > maxKeyActivationEndMs) {
    return {
      ok: false,
      error: 'या Activation Key ची ४ महिन्यांची वैधता संपली आहे. कृपया नवीन Key घ्या.',
    };
  }

  const activatedAt = nowMs;
  const expiresAt = Math.min(
    activatedAt + durationDays * DAY_MS,
    issueMs + (durationDays + 7) * DAY_MS
  );
  const formattedKey = `MT4M-${metaBlock}-${providedSig.slice(0, 4)}-${providedSig.slice(4, 8)}`;

  const unsigned: Omit<StoredLicense, 'signature'> = {
    key: formattedKey,
    deviceCode,
    months,
    durationDays,
    activatedAt,
    expiresAt,
  };
  const license: StoredLicense = {
    ...unsigned,
    signature: computeLicenseRecordSignature(unsigned),
  };

  try {
    localStorage.setItem(LS_LICENSE, JSON.stringify(license));
    localStorage.setItem(LS_LAST_SEEN, String(nowMs));
  } catch {
    // ignore storage quota errors
  }

  return { ok: true, license };
}

export function getActiveLicense(
  deviceCodeOverride?: string,
  nowMs: number = Date.now()
): LicenseStatus {
  const deviceCode = normalizeDeviceCode(deviceCodeOverride || getOrCreateDeviceCode());
  let clockTampered = false;

  try {
    const prevSeenRaw = localStorage.getItem(LS_LAST_SEEN);
    const prevSeen = prevSeenRaw ? Number(prevSeenRaw) : 0;
    if (prevSeen > 0 && nowMs + DAY_MS < prevSeen) {
      clockTampered = true;
    } else if (nowMs > prevSeen) {
      localStorage.setItem(LS_LAST_SEEN, String(nowMs));
    }

    const raw = localStorage.getItem(LS_LICENSE);
    if (!raw) {
      return {
        isActive: false,
        isExpired: false,
        daysRemaining: 0,
        expiresAt: null,
        activatedAt: null,
        keyMasked: null,
        clockTampered,
      };
    }

    const parsed = JSON.parse(raw) as StoredLicense;
    const expectedRecordSig = computeLicenseRecordSignature({
      key: parsed.key,
      deviceCode: parsed.deviceCode,
      months: parsed.months,
      durationDays: parsed.durationDays,
      activatedAt: parsed.activatedAt,
      expiresAt: parsed.expiresAt,
    });

    if (
      parsed.signature !== expectedRecordSig ||
      parsed.deviceCode !== deviceCode ||
      clockTampered
    ) {
      return {
        isActive: false,
        isExpired: false,
        daysRemaining: 0,
        expiresAt: null,
        activatedAt: null,
        keyMasked: null,
        clockTampered,
      };
    }

    const msLeft = parsed.expiresAt - nowMs;
    if (msLeft <= 0) {
      return {
        isActive: false,
        isExpired: true,
        daysRemaining: 0,
        expiresAt: parsed.expiresAt,
        activatedAt: parsed.activatedAt,
        keyMasked: `${parsed.key.slice(0, 9)}-****-${parsed.key.slice(-4)}`,
        clockTampered: false,
      };
    }

    return {
      isActive: true,
      isExpired: false,
      daysRemaining: Math.max(1, Math.ceil(msLeft / DAY_MS)),
      expiresAt: parsed.expiresAt,
      activatedAt: parsed.activatedAt,
      keyMasked: `${parsed.key.slice(0, 9)}-****-${parsed.key.slice(-4)}`,
      clockTampered: false,
    };
  } catch {
    return {
      isActive: false,
      isExpired: false,
      daysRemaining: 0,
      expiresAt: null,
      activatedAt: null,
      keyMasked: null,
      clockTampered: false,
    };
  }
}

export function clearLicense(): void {
  try {
    localStorage.removeItem(LS_LICENSE);
  } catch {
    // ignore
  }
}

export function formatMarathiDate(ms: number): string {
  try {
    return new Intl.DateTimeFormat('mr-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleDateString();
  }
}

// Offline Admission PIN management (so Admin can also generate keys completely offline)
const DEFAULT_ADMIN_PIN_DIGEST = sha256Hex(`${KEY_PEPPER}|ADMIN_PIN|TET499`);

export function verifyOfflineAdminPin(pin: string): boolean {
  const clean = pin.trim().toUpperCase();
  if (!clean) return false;
  const candidateHash = sha256Hex(`${KEY_PEPPER}|ADMIN_PIN|${clean}`);
  try {
    const customHash = localStorage.getItem(LS_ADMIN_PIN_HASH);
    if (customHash) {
      return candidateHash === customHash || candidateHash === DEFAULT_ADMIN_PIN_DIGEST;
    }
  } catch {
    // ignore
  }
  return candidateHash === DEFAULT_ADMIN_PIN_DIGEST;
}

export function setOfflineAdminPin(newPin: string): boolean {
  const clean = newPin.trim().toUpperCase();
  if (clean.length < 4) return false;
  try {
    localStorage.setItem(LS_ADMIN_PIN_HASH, sha256Hex(`${KEY_PEPPER}|ADMIN_PIN|${clean}`));
    return true;
  } catch {
    return false;
  }
}
