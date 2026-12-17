import { SubjectId } from '../types';

export const STARTER_QUESTION_COUNTS: Record<SubjectId, number> = {
  cdp: 1110,
  marathi: 3545,
  english: 980,
  hindi: 1440,
  maths_p1: 953,
  evs: 955,
  maths_p2: 458,
  science: 473,
  social_science: 628,
};

export const TOTAL_STARTER_QUESTIONS_COUNT = Object.values(
  STARTER_QUESTION_COUNTS
).reduce((sum, count) => sum + count, 0);
