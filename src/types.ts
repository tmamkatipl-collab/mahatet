export type ExamLevel = 'primary' | 'secondary';
export type SecondaryStream = 'none' | 'science_math' | 'social_science';
export type PlanType = 'free' | 'paid';
export type UserRole = 'student' | 'admin';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export type SubjectId =
  | 'cdp'
  | 'marathi'
  | 'english'
  | 'hindi'
  | 'maths_p1'
  | 'evs'
  | 'maths_p2'
  | 'science'
  | 'social_science';

export interface UserProfile {
  uid: string;
  loginId: string;
  name: string;
  mobile: string;
  level: ExamLevel;
  stream: SecondaryStream;
  plan: PlanType;
  role: UserRole;
  approvalStatus: ApprovalStatus;
  isOfflineLocal?: boolean;
  deviceCode?: string;
  planExpiresAt?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChapterDefinition {
  chapterNo: number;
  title: string;
  subtitle: string;
}

export interface SubjectDefinition {
  id: SubjectId;
  name: string;
  shortName: string;
  description: string;
  levels: ExamLevel[];
  streams?: SecondaryStream[];
  chapters: ChapterDefinition[];
}

export interface MCQQuestion {
  id: string;
  level: 'primary' | 'secondary' | 'both';
  subjectId: SubjectId;
  chapterNo: number;
  chapterTitle: string;
  questionText: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  difficulty: 'easy' | 'medium' | 'hard';
  passageTitle?: string;
  passage?: string;
  isFreeSample?: boolean;
  source?: 'starter' | 'admin';
  createdBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TestAttempt {
  id: string;
  userId: string;
  userName: string;
  testTitle: string;
  level: ExamLevel;
  subjectId: string;
  score: number;
  total: number;
  percentage: number;
  durationSeconds: number;
  answerRecords: string[];
  createdAt?: unknown;
}

export interface StudyProgress {
  userId: string;
  subjectId: SubjectId;
  solvedCount: number;
  correctCount: number;
  completedChapters: number[];
  lastStudiedIds: string[];
  updatedAt?: unknown;
}

export interface StudyNoteTable {
  title?: string;
  headers: string[];
  rows: string[][];
}

export interface StudyNoteSection {
  title: string;
  points: string[];
  tricks?: string[];
  examples?: string[];
  tables?: StudyNoteTable[];
}

export interface ChapterStudyNote {
  subjectId: SubjectId;
  chapterNo: number;
  title: string;
  summary: string;
  sections: StudyNoteSection[];
}

