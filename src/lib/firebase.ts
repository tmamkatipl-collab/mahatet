import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore, serverTimestamp, Timestamp } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  ApprovalStatus,
  ExamLevel,
  PlanType,
  SecondaryStream,
  UserProfile,
  UserRole,
} from '../types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export const BOOTSTRAPPED_ADMIN_EMAIL = 'tmamkatipl@gmail.com';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

testConnection();

export function loginIdToAuthEmail(loginId: string): string {
  const cleaned = loginId.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  return `${cleaned.toLowerCase()}@mahatet-portal.app`;
}

export function generateStudentLoginId(): string {
  const num = Math.floor(10000 + Math.random() * 90000);
  return `TET${num}`;
}

const ALLOWED_USER_KEYS = new Set([
  'uid',
  'loginId',
  'name',
  'mobile',
  'level',
  'stream',
  'plan',
  'role',
  'approvalStatus',
  'createdAt',
  'updatedAt',
]);

function isFirestoreTimestamp(val: unknown): boolean {
  return (
    val instanceof Timestamp ||
    (typeof val === 'object' &&
      val !== null &&
      typeof (val as { seconds?: unknown }).seconds === 'number')
  );
}

export function isLegacyUserDoc(user: UserProfile): boolean {
  const keys = Object.keys(user);
  if (keys.some((k) => !ALLOWED_USER_KEYS.has(k))) return true;
  if (!user.uid || !/^[a-zA-Z0-9_-]{1,128}$/.test(user.uid)) return true;
  if (!user.loginId || !/^(TET[0-9]{5}|ADMIN)$/.test(user.loginId)) return true;
  if (
    !user.approvalStatus ||
    !['pending', 'approved', 'rejected'].includes(user.approvalStatus)
  ) {
    return true;
  }
  if (!user.mobile || !/^[0-9]{10}$/.test(user.mobile)) return true;
  if (!user.name || user.name.trim().length < 2 || user.name.trim().length > 80) {
    return true;
  }
  if (!['primary', 'secondary'].includes(user.level)) return true;
  if (user.level === 'primary' && user.stream !== 'none') return true;
  if (
    user.level === 'secondary' &&
    !['science_math', 'social_science'].includes(user.stream)
  ) {
    return true;
  }
  if (!['free', 'paid'].includes(user.plan)) return true;
  if (!['student', 'admin'].includes(user.role)) return true;
  if (!isFirestoreTimestamp(user.createdAt)) return true;
  return false;
}

export function buildNormalizedUserPayload(
  user: UserProfile,
  uidFallback: string,
  overrides: Partial<UserProfile> = {}
) {
  const nextRole: UserRole =
    overrides.role ?? (user.role === 'admin' ? 'admin' : 'student');
  const nextLevel: ExamLevel =
    overrides.level ?? (user.level === 'secondary' ? 'secondary' : 'primary');
  const candidateStream = overrides.stream ?? user.stream;
  const nextStream: SecondaryStream =
    nextLevel === 'primary'
      ? 'none'
      : candidateStream === 'science_math' || candidateStream === 'social_science'
      ? candidateStream
      : 'science_math';

  const rawLoginId = String(overrides.loginId ?? user.loginId ?? '').trim();
  const validLoginId = /^(TET[0-9]{5}|ADMIN)$/.test(rawLoginId)
    ? rawLoginId
    : nextRole === 'admin'
    ? 'ADMIN'
    : generateStudentLoginId();

  const rawMobile = String(overrides.mobile ?? user.mobile ?? '').replace(/\D/g, '');
  const validMobile = /^[0-9]{10}$/.test(rawMobile) ? rawMobile : '0000000000';

  const rawName = String(overrides.name ?? user.name ?? '').trim();
  const validName =
    rawName.length >= 2
      ? rawName.slice(0, 80)
      : nextRole === 'admin'
      ? 'Admin'
      : 'विद्यार्थी';

  const nextPlan: PlanType =
    overrides.plan ?? (user.plan === 'paid' ? 'paid' : 'free');

  const rawApproval = overrides.approvalStatus ?? user.approvalStatus;
  const nextApproval: ApprovalStatus =
    rawApproval === 'approved' ||
    rawApproval === 'pending' ||
    rawApproval === 'rejected'
      ? rawApproval
      : nextRole === 'admin'
      ? 'approved'
      : 'pending';

  return {
    uid: user.uid || uidFallback,
    loginId: validLoginId,
    name: validName,
    mobile: validMobile,
    level: nextLevel,
    stream: nextStream,
    plan: nextPlan,
    role: nextRole,
    approvalStatus: nextApproval,
    createdAt: isFirestoreTimestamp(user.createdAt)
      ? user.createdAt
      : serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}
