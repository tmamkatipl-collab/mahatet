import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type {
  ApprovalStatus,
  ExamLevel,
  MCQQuestion,
  PlanType,
  SecondaryStream,
  StudyProgress,
  SubjectId,
  TestAttempt,
  UserProfile,
  UserRole,
} from '../types';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'tmamkatipl@gmail.com';

export function loginIdToAuthEmail(loginId: string): string {
  const cleaned = loginId.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  return `${cleaned.toLowerCase()}@mahatet-portal.app`;
}

export function generateStudentLoginId(): string {
  const num = Math.floor(10000 + Math.random() * 90000);
  return `TET${num}`;
}

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
const supabaseAnonKey =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export interface SupabaseProfileRow {
  id: string;
  login_id: string;
  name: string;
  mobile: string;
  level: ExamLevel;
  stream: SecondaryStream;
  plan: PlanType;
  role: UserRole;
  approval_status: ApprovalStatus;
  device_code?: string | null;
  plan_expires_at?: number | null;
  created_at?: string;
  updated_at?: string;
}

export interface SupabaseQuestionRow {
  id: string;
  level: 'primary' | 'secondary' | 'both';
  subject_id: SubjectId;
  chapter_no: number;
  chapter_title: string;
  question_text: string;
  options: [string, string, string, string];
  correct_index: 0 | 1 | 2 | 3;
  explanation: string;
  difficulty: 'easy' | 'medium' | 'hard';
  is_free_sample: boolean;
  created_by?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface SupabaseStudyProgressRow {
  user_id: string;
  subject_id: SubjectId;
  solved_count: number;
  correct_count: number;
  completed_chapters: number[];
  last_studied_ids: string[];
  updated_at?: string;
}

export interface SupabaseTestAttemptRow {
  id: string;
  user_id: string;
  user_name: string;
  test_title: string;
  level: ExamLevel;
  subject_id: string;
  score: number;
  total: number;
  percentage: number;
  duration_seconds: number;
  answer_records: string[];
  created_at?: string;
}

export function mapSupabaseProfile(row: SupabaseProfileRow): UserProfile {
  return {
    uid: row.id,
    loginId: row.login_id,
    name: row.name,
    mobile: row.mobile,
    level: row.level,
    stream: row.stream,
    plan: row.plan,
    role: row.role,
    approvalStatus: row.approval_status,
    deviceCode: row.device_code || undefined,
    planExpiresAt: row.plan_expires_at ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapSupabaseQuestion(row: SupabaseQuestionRow): MCQQuestion {
  return {
    id: row.id,
    level: row.level,
    subjectId: row.subject_id,
    chapterNo: row.chapter_no,
    chapterTitle: row.chapter_title,
    questionText: row.question_text,
    options: row.options,
    correctIndex: row.correct_index,
    explanation: row.explanation || '',
    difficulty: row.difficulty,
    isFreeSample: row.is_free_sample,
    source: 'admin',
    createdBy: row.created_by || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapSupabaseProgress(row: SupabaseStudyProgressRow): StudyProgress {
  return {
    userId: row.user_id,
    subjectId: row.subject_id,
    solvedCount: row.solved_count,
    correctCount: row.correct_count,
    completedChapters: Array.isArray(row.completed_chapters) ? row.completed_chapters : [],
    lastStudiedIds: Array.isArray(row.last_studied_ids) ? row.last_studied_ids : [],
    updatedAt: row.updated_at,
  };
}

export function mapSupabaseAttempt(row: SupabaseTestAttemptRow): TestAttempt {
  return {
    id: row.id,
    userId: row.user_id,
    userName: row.user_name,
    testTitle: row.test_title,
    level: row.level,
    subjectId: row.subject_id,
    score: row.score,
    total: row.total,
    percentage: row.percentage,
    durationSeconds: row.duration_seconds,
    answerRecords: Array.isArray(row.answer_records) ? row.answer_records : [],
    createdAt: row.created_at,
  };
}
