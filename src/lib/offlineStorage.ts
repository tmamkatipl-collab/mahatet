import { StudyProgress, TestAttempt, UserProfile } from '../types';
import { getActiveLicense, getOrCreateDeviceCode } from './activationKey';

const LS_OFFLINE_PROFILE = 'mahatet_offline_profile_v1';
const LS_OFFLINE_PROGRESS = 'mahatet_offline_progress_v1';
const LS_OFFLINE_ATTEMPTS = 'mahatet_offline_attempts_v1';
const LS_KEYGEN_HISTORY = 'mahatet_keygen_history_v1';

export interface GeneratedKeyRecord {
  id: string;
  deviceCode: string;
  studentName: string;
  mobile: string;
  key: string;
  months: number;
  feeInr: number;
  createdAt: number;
}

export function loadOfflineProfile(): UserProfile | null {
  try {
    const raw = localStorage.getItem(LS_OFFLINE_PROFILE);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserProfile;
    if (!parsed || !parsed.uid || !parsed.name) return null;

    const deviceCode = getOrCreateDeviceCode();
    const license = getActiveLicense(deviceCode);
    return {
      ...parsed,
      isOfflineLocal: true,
      deviceCode,
      plan: license.isActive ? 'paid' : 'free',
      planExpiresAt: license.expiresAt ?? undefined,
      approvalStatus: 'approved',
      role: 'student',
    };
  } catch {
    return null;
  }
}

export function saveOfflineProfile(profile: UserProfile): UserProfile {
  const deviceCode = getOrCreateDeviceCode();
  const license = getActiveLicense(deviceCode);
  const normalized: UserProfile = {
    ...profile,
    isOfflineLocal: true,
    deviceCode,
    plan: license.isActive ? 'paid' : 'free',
    planExpiresAt: license.expiresAt ?? undefined,
    approvalStatus: 'approved',
    role: 'student',
  };
  try {
    localStorage.setItem(LS_OFFLINE_PROFILE, JSON.stringify(normalized));
  } catch {
    // ignore quota errors
  }
  return normalized;
}

export function clearOfflineProfile(): void {
  try {
    localStorage.removeItem(LS_OFFLINE_PROFILE);
  } catch {
    // ignore
  }
}

export function loadOfflineProgressMap(): Record<string, StudyProgress> {
  try {
    const raw = localStorage.getItem(LS_OFFLINE_PROGRESS);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, StudyProgress>;
  } catch {
    return {};
  }
}

export function saveOfflineSubjectProgress(updated: StudyProgress): void {
  try {
    const current = loadOfflineProgressMap();
    current[updated.subjectId] = updated;
    localStorage.setItem(LS_OFFLINE_PROGRESS, JSON.stringify(current));
  } catch {
    // ignore
  }
}

export function loadOfflineAttempts(): TestAttempt[] {
  try {
    const raw = localStorage.getItem(LS_OFFLINE_ATTEMPTS);
    if (!raw) return [];
    const list = JSON.parse(raw) as TestAttempt[];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function saveOfflineAttempt(attempt: TestAttempt): void {
  try {
    const existing = loadOfflineAttempts();
    const next = [attempt, ...existing].slice(0, 100);
    localStorage.setItem(LS_OFFLINE_ATTEMPTS, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export function loadGeneratedKeysHistory(): GeneratedKeyRecord[] {
  try {
    const raw = localStorage.getItem(LS_KEYGEN_HISTORY);
    if (!raw) return [];
    const list = JSON.parse(raw) as GeneratedKeyRecord[];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function saveGeneratedKeyRecord(rec: GeneratedKeyRecord): GeneratedKeyRecord[] {
  try {
    const existing = loadGeneratedKeysHistory();
    const next = [rec, ...existing].slice(0, 60);
    localStorage.setItem(LS_KEYGEN_HISTORY, JSON.stringify(next));
    return next;
  } catch {
    return [rec];
  }
}
