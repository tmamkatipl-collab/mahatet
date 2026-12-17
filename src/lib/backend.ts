import type {
  ApprovalStatus,
  ExamLevel,
  MCQQuestion,
  PlanType,
  SecondaryStream,
  StudyProgress,
  TestAttempt,
  UserProfile,
} from '../types';
import {
  GeneratedKeyRecord,
  saveOfflineAttempt,
  saveOfflineProfile,
  saveOfflineSubjectProgress,
} from './offlineStorage';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  generateStudentLoginId,
  isSupabaseConfigured,
  loginIdToAuthEmail,
  mapSupabaseAttempt,
  mapSupabaseProfile,
  mapSupabaseProgress,
  mapSupabaseQuestion,
  supabase,
  SupabaseProfileRow,
  SupabaseQuestionRow,
  SupabaseStudyProgressRow,
  SupabaseTestAttemptRow,
} from './supabase';

export interface AuthSessionUser {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  displayName?: string | null;
}

const SUPABASE_NOT_CONFIGURED_MSG =
  'Supabase कॉन्फिगर केलेले नाही (VITE_SUPABASE_URL आणि VITE_SUPABASE_ANON_KEY सेट करा). तोपर्यंत तुम्ही "मोबाईल / ऑफलाईन अभ्यास" वापरू शकता.';

export function getActiveBackendName(): 'supabase' | 'offline' {
  return isSupabaseConfigured ? 'supabase' : 'offline';
}

function requireSupabase() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(SUPABASE_NOT_CONFIGURED_MSG);
  }
  return supabase;
}

export function subscribeToAuthChanges(
  onUserChanged: (user: AuthSessionUser | null) => Promise<void> | void
): () => void {
  if (!isSupabaseConfigured || !supabase) {
    void onUserChanged(null);
    return () => {};
  }

  let active = true;

  void supabase.auth.getSession().then(({ data }) => {
    if (!active) return;
    const u = data.session?.user;
    void onUserChanged(
      u
        ? {
            uid: u.id,
            email: u.email ?? null,
            emailVerified: Boolean(u.email_confirmed_at),
            displayName: (u.user_metadata?.full_name as string | undefined) ?? null,
          }
        : null
    );
  });

  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((_event, session) => {
    if (!active) return;
    const u = session?.user;
    void onUserChanged(
      u
        ? {
            uid: u.id,
            email: u.email ?? null,
            emailVerified: Boolean(u.email_confirmed_at),
            displayName: (u.user_metadata?.full_name as string | undefined) ?? null,
          }
        : null
    );
  });

  return () => {
    active = false;
    subscription.unsubscribe();
  };
}

export async function fetchOrBootstrapProfile(
  authUser: AuthSessionUser
): Promise<UserProfile | null> {
  if (!isSupabaseConfigured || !supabase) {
    return null;
  }

  const isBootstrapped =
    authUser.email === BOOTSTRAPPED_ADMIN_EMAIL && authUser.emailVerified;

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', authUser.uid)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    return null;
  }

  let prof = mapSupabaseProfile(data as SupabaseProfileRow);
  if (isBootstrapped && (prof.role !== 'admin' || prof.approvalStatus !== 'approved')) {
    const { data: updated, error: updErr } = await supabase
      .from('profiles')
      .update({
        role: 'admin',
        login_id: 'ADMIN',
        approval_status: 'approved',
      })
      .eq('id', authUser.uid)
      .select('*')
      .single();
    if (!updErr && updated) {
      prof = mapSupabaseProfile(updated as SupabaseProfileRow);
    }
  }
  return prof;
}

export async function registerOnlineStudent(input: {
  name: string;
  mobile: string;
  password: string;
  level: ExamLevel;
  stream: SecondaryStream;
  plan: PlanType;
  deviceCode: string;
  planExpiresAt?: number;
}): Promise<{ profile: UserProfile; needsEmailConfirm?: boolean }> {
  const client = requireSupabase();
  const assignedLoginId = generateStudentLoginId();
  const syntheticEmail = loginIdToAuthEmail(assignedLoginId);

  const { data, error } = await client.auth.signUp({
    email: syntheticEmail,
    password: input.password,
    options: {
      data: {
        name: input.name,
        mobile: input.mobile,
        login_id: assignedLoginId,
        level: input.level,
        stream: input.stream,
        plan: input.plan,
        role: 'student',
        device_code: input.deviceCode,
        plan_expires_at: input.planExpiresAt ?? null,
      },
    },
  });

  if (error || !data.user) {
    throw new Error(error?.message || 'नोंदणी अयशस्वी झाली.');
  }

  const row: Omit<SupabaseProfileRow, 'created_at' | 'updated_at'> = {
    id: data.user.id,
    login_id: assignedLoginId,
    name: input.name,
    mobile: input.mobile,
    level: input.level,
    stream: input.stream,
    plan: input.plan,
    role: 'student',
    approval_status: 'pending',
    device_code: input.deviceCode,
    plan_expires_at: input.planExpiresAt ?? null,
  };

  if (data.session) {
    const { error: insErr } = await client
      .from('profiles')
      .upsert(row, { onConflict: 'id' });
    if (insErr) throw new Error(insErr.message);
  }

  return {
    profile: mapSupabaseProfile(row as SupabaseProfileRow),
    needsEmailConfirm: !data.session,
  };
}

export async function loginOnlineStudentWithId(
  loginId: string,
  password: string
): Promise<void> {
  const client = requireSupabase();
  const syntheticEmail = loginIdToAuthEmail(loginId);
  const { error } = await client.auth.signInWithPassword({
    email: syntheticEmail,
    password,
  });
  if (error) throw new Error(error.message);
}

export async function loginAdminWithEmailPassword(
  email: string,
  password: string
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message);
}

export async function loginAdminWithGoogle(): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin,
    },
  });
  if (error) throw new Error(error.message);
}

export async function completeAdminProfile(input: {
  uid: string;
  name: string;
  mobile: string;
}): Promise<UserProfile> {
  const client = requireSupabase();
  const adminProfile: UserProfile = {
    uid: input.uid,
    loginId: 'ADMIN',
    name: input.name,
    mobile: input.mobile,
    level: 'primary',
    stream: 'none',
    plan: 'paid',
    role: 'admin',
    approvalStatus: 'approved',
  };

  const row: Omit<SupabaseProfileRow, 'created_at' | 'updated_at'> = {
    id: input.uid,
    login_id: 'ADMIN',
    name: input.name,
    mobile: input.mobile,
    level: 'primary',
    stream: 'none',
    plan: 'paid',
    role: 'admin',
    approval_status: 'approved',
  };

  const { error } = await client
    .from('profiles')
    .upsert(row, { onConflict: 'id' });
  if (error) throw new Error(error.message);
  return adminProfile;
}

export async function signOutActiveBackend(): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  await supabase.auth.signOut();
}

export async function fetchCustomQuestions(
  profile: UserProfile,
  isAdmin: boolean
): Promise<MCQQuestion[]> {
  if (profile.isOfflineLocal) return [];
  if (!isAdmin && profile.approvalStatus !== 'approved') return [];
  if (!isSupabaseConfigured || !supabase) return [];

  let q = supabase.from('questions').select('*').limit(300);
  if (!isAdmin && profile.plan !== 'paid') {
    q = q.eq('is_free_sample', true);
  }
  const { data, error } = await q;
  if (error) return [];
  return ((data || []) as SupabaseQuestionRow[]).map(mapSupabaseQuestion);
}

export async function fetchStudentActivity(uid: string): Promise<{
  progressMap: Record<string, StudyProgress>;
  attempts: TestAttempt[];
}> {
  if (!isSupabaseConfigured || !supabase) {
    return { progressMap: {}, attempts: [] };
  }

  const [{ data: progRows }, { data: attRows }] = await Promise.all([
    supabase.from('study_progress').select('*').eq('user_id', uid).limit(20),
    supabase
      .from('test_attempts')
      .select('*')
      .eq('user_id', uid)
      .order('created_at', { ascending: false })
      .limit(60),
  ]);

  const pMap: Record<string, StudyProgress> = {};
  for (const r of (progRows || []) as SupabaseStudyProgressRow[]) {
    const mapped = mapSupabaseProgress(r);
    pMap[mapped.subjectId] = mapped;
  }

  const attempts = ((attRows || []) as SupabaseTestAttemptRow[]).map(mapSupabaseAttempt);
  return { progressMap: pMap, attempts };
}

export async function persistStudyProgress(
  user: UserProfile,
  payload: StudyProgress
): Promise<void> {
  if (user.isOfflineLocal || !isSupabaseConfigured || !supabase) {
    saveOfflineSubjectProgress(payload);
    return;
  }

  try {
    const { error } = await supabase.from('study_progress').upsert({
      user_id: user.uid,
      subject_id: payload.subjectId,
      solved_count: payload.solvedCount,
      correct_count: payload.correctCount,
      completed_chapters: payload.completedChapters,
      last_studied_ids: payload.lastStudiedIds,
    });
    if (error) throw new Error(error.message);
  } catch {
    saveOfflineSubjectProgress(payload);
  }
}

export async function persistTestAttempt(
  user: UserProfile,
  payload: TestAttempt
): Promise<void> {
  if (user.isOfflineLocal || !isSupabaseConfigured || !supabase) {
    saveOfflineAttempt(payload);
    return;
  }

  try {
    const { error } = await supabase.from('test_attempts').insert({
      id: payload.id,
      user_id: user.uid,
      user_name: payload.userName,
      test_title: payload.testTitle,
      level: payload.level,
      subject_id: payload.subjectId,
      score: payload.score,
      total: payload.total,
      percentage: payload.percentage,
      duration_seconds: payload.durationSeconds,
      answer_records: payload.answerRecords,
    });
    if (error) throw new Error(error.message);
  } catch {
    saveOfflineAttempt(payload);
  }
}

export async function persistPaidUpgrade(
  user: UserProfile,
  deviceCode: string,
  expiresAt: number
): Promise<UserProfile> {
  const updatedProfile: UserProfile = {
    ...user,
    plan: 'paid',
    deviceCode,
    planExpiresAt: expiresAt,
  };

  if (user.isOfflineLocal || !isSupabaseConfigured || !supabase) {
    return saveOfflineProfile(updatedProfile);
  }

  try {
    await supabase
      .from('profiles')
      .update({
        plan: 'paid',
        device_code: deviceCode,
        plan_expires_at: expiresAt,
      })
      .eq('id', user.uid);
  } catch {
    // Offline activation remains valid locally
  }
  return updatedProfile;
}

// ==================== ADMIN BACKEND OPERATIONS (SUPABASE) ====================

export async function adminFetchUsersAndStats(): Promise<{
  users: UserProfile[];
  attemptsCount: number;
}> {
  const client = requireSupabase();
  const [{ data: rows, error }, { count }] = await Promise.all([
    client
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200),
    client.from('test_attempts').select('*', { count: 'exact', head: true }),
  ]);

  if (error) throw new Error(error.message);
  return {
    users: ((rows || []) as SupabaseProfileRow[]).map(mapSupabaseProfile),
    attemptsCount: count || 0,
  };
}

export async function adminSaveQuestion(
  adminUid: string,
  payload: Omit<MCQQuestion, 'id' | 'source' | 'createdBy' | 'createdAt' | 'updatedAt'>,
  editingId: string | null
): Promise<string> {
  const client = requireSupabase();
  const qId =
    editingId || `q_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const row = {
    id: qId,
    level: payload.level,
    subject_id: payload.subjectId,
    chapter_no: payload.chapterNo,
    chapter_title: payload.chapterTitle,
    question_text: payload.questionText,
    options: payload.options,
    correct_index: payload.correctIndex,
    explanation: payload.explanation,
    difficulty: payload.difficulty,
    is_free_sample: Boolean(payload.isFreeSample),
    created_by: adminUid,
  };

  const { error } = editingId
    ? await client.from('questions').update(row).eq('id', editingId)
    : await client.from('questions').insert(row);
  if (error) throw new Error(error.message);
  return qId;
}

export async function adminDeleteQuestionById(qId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('questions').delete().eq('id', qId);
  if (error) throw new Error(error.message);
}

export async function adminBatchImportQuestions(
  adminUid: string,
  questions: Omit<MCQQuestion, 'id'>[]
): Promise<void> {
  const client = requireSupabase();
  for (let i = 0; i < questions.length; i += 200) {
    const chunk = questions.slice(i, i + 200).map((q, idx) => ({
      id: `q_xl_${Date.now()}_${i + idx}_${Math.random().toString(36).slice(2, 6)}`,
      level: q.level,
      subject_id: q.subjectId,
      chapter_no: q.chapterNo,
      chapter_title: q.chapterTitle,
      question_text: q.questionText,
      options: q.options,
      correct_index: q.correctIndex,
      explanation: q.explanation || '',
      difficulty: q.difficulty,
      is_free_sample: Boolean(q.isFreeSample),
      created_by: adminUid,
    }));
    const { error } = await client.from('questions').insert(chunk);
    if (error) throw new Error(error.message);
  }
}

export async function adminUpdateUserPlan(
  targetUser: UserProfile,
  nextPlan: PlanType
): Promise<UserProfile> {
  const client = requireSupabase();
  const { error } = await client
    .from('profiles')
    .update({ plan: nextPlan })
    .eq('id', targetUser.uid);
  if (error) throw new Error(error.message);
  return { ...targetUser, plan: nextPlan };
}

export async function adminUpdateApproval(
  targetUser: UserProfile,
  nextStatus: ApprovalStatus
): Promise<UserProfile> {
  const client = requireSupabase();
  const { error } = await client
    .from('profiles')
    .update({ approval_status: nextStatus })
    .eq('id', targetUser.uid);
  if (error) throw new Error(error.message);
  return { ...targetUser, approvalStatus: nextStatus };
}

export async function adminSyncGeneratedKey(rec: GeneratedKeyRecord): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  try {
    const { data } = await supabase.auth.getUser();
    if (!data.user) return;
    await supabase.from('activation_keys').insert({
      id: rec.id,
      device_code: rec.deviceCode,
      student_name: rec.studentName,
      mobile: rec.mobile,
      activation_key: rec.key,
      months: rec.months,
      fee_inr: rec.feeInr,
      created_by: data.user.id,
    });
  } catch {
    // Non-fatal if offline
  }
}
