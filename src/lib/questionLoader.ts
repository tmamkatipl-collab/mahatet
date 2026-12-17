import { MCQQuestion, SubjectId } from '../types';

const SUBJECT_ORDER: SubjectId[] = [
  'cdp',
  'marathi',
  'english',
  'hindi',
  'maths_p1',
  'evs',
  'maths_p2',
  'science',
  'social_science',
];

const cache = new Map<SubjectId, MCQQuestion[]>();
const inflight = new Map<SubjectId, Promise<MCQQuestion[]>>();

export async function loadSubjectQuestions(subjectId: SubjectId): Promise<MCQQuestion[]> {
  const cached = cache.get(subjectId);
  if (cached) return cached;

  const existingPromise = inflight.get(subjectId);
  if (existingPromise) return existingPromise;

  const promise = (async () => {
    const res = await fetch(`/data/questions/${subjectId}.json`);
    if (!res.ok) {
      throw new Error(`प्रश्नसंच लोड करता आला नाही (${subjectId}: HTTP ${res.status})`);
    }
    const data = (await res.json()) as MCQQuestion[];
    cache.set(subjectId, data);
    return data;
  })().finally(() => {
    inflight.delete(subjectId);
  });

  inflight.set(subjectId, promise);
  return promise;
}

export async function loadSubjectsQuestions(subjectIds: SubjectId[]): Promise<MCQQuestion[]> {
  const unique = Array.from(new Set(subjectIds));
  await Promise.all(unique.map((id) => loadSubjectQuestions(id)));
  return getCachedStarterQuestions();
}

export async function loadAllStarterQuestions(): Promise<MCQQuestion[]> {
  return loadSubjectsQuestions(SUBJECT_ORDER);
}

export function getCachedStarterQuestions(): MCQQuestion[] {
  const all: MCQQuestion[] = [];
  for (const sub of SUBJECT_ORDER) {
    const list = cache.get(sub);
    if (list) {
      all.push(...list);
    }
  }
  return all;
}

export function areSubjectsCached(subjectIds: SubjectId[]): boolean {
  return subjectIds.every((id) => cache.has(id));
}
