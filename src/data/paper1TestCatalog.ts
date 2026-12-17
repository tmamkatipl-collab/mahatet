import { MCQQuestion, SubjectId } from '../types';
import { MAHA_TET_2025_PAPER_1_QUESTIONS } from './mahaTet2025Paper1';

export type Paper1SubjectId = 'marathi' | 'english' | 'cdp' | 'maths_p1' | 'evs';

export interface Paper1SectionMeta {
  subjectId: Paper1SubjectId;
  label: string;
  shortLabel: string;
  startIdx: number; // 0-based inclusive
  endIdx: number; // 0-based exclusive
  questionCount: number;
}

export const PAPER1_SECTIONS: Paper1SectionMeta[] = [
  {
    subjectId: 'marathi',
    label: 'विभाग १ · मराठी भाषा',
    shortLabel: 'मराठी',
    startIdx: 0,
    endIdx: 30,
    questionCount: 30,
  },
  {
    subjectId: 'english',
    label: 'विभाग २ · इंग्रजी भाषा',
    shortLabel: 'इंग्रजी',
    startIdx: 30,
    endIdx: 60,
    questionCount: 30,
  },
  {
    subjectId: 'cdp',
    label: 'विभाग ३ · बालमानसशास्त्र व अध्यापनशास्त्र',
    shortLabel: 'बालमानसशास्त्र',
    startIdx: 60,
    endIdx: 90,
    questionCount: 30,
  },
  {
    subjectId: 'maths_p1',
    label: 'विभाग ४ · गणित',
    shortLabel: 'गणित',
    startIdx: 90,
    endIdx: 120,
    questionCount: 30,
  },
  {
    subjectId: 'evs',
    label: 'विभाग ५ · परिसर अभ्यास',
    shortLabel: 'परिसर अभ्यास',
    startIdx: 120,
    endIdx: 150,
    questionCount: 30,
  },
];

export const PAPER1_SUBJECT_TESTS_COUNT = 20;
export const PAPER1_FULL_PAPERS_COUNT = 10;
export const PAPER1_SUBJECT_TEST_QUESTIONS = 30;
export const PAPER1_FULL_PAPER_QUESTIONS = 150;

export interface Paper1SubjectTestItem {
  testNo: number;
  subjectId: Paper1SubjectId;
  title: string;
  subtitle: string;
  durationSeconds: number;
  questions: MCQQuestion[];
}

export interface Paper1FullPaperItem {
  paperNo: number;
  subjectId: string; // e.g., 'full_paper_1' .. 'full_paper_10'
  title: string;
  subtitle: string;
  badgeText: string;
  durationSeconds: number;
  questions: MCQQuestion[];
}

const TOTAL_DISJOINT_SLOTS = PAPER1_SUBJECT_TESTS_COUNT + (PAPER1_FULL_PAPERS_COUNT - 1); // 20 + 9 = 29

/**
 * Interleave standalone questions across chapters so each 30-question test
 * reflects balanced curriculum topics rather than all questions from one chapter.
 */
function interleaveByChapter(items: MCQQuestion[]): MCQQuestion[] {
  const byChapter = new Map<number, MCQQuestion[]>();
  for (const q of items) {
    const ch = q.chapterNo || 1;
    const list = byChapter.get(ch) || [];
    list.push(q);
    byChapter.set(ch, list);
  }
  const chapters = [...byChapter.keys()].sort((a, b) => a - b);
  const result: MCQQuestion[] = [];
  let round = 0;
  let remaining = true;
  while (remaining) {
    remaining = false;
    for (const ch of chapters) {
      const list = byChapter.get(ch)!;
      if (round < list.length) {
        result.push(list[round]);
        remaining = true;
      }
    }
    round++;
  }
  return result;
}

/**
 * Deterministically partitions a subject's non-2025 pool into 29 disjoint 30-question sets:
 *   - slots 0..19 -> Subject Tests 1..20 (30 Qs each = 600 Qs)
 *   - slots 20..28 -> Full Question Papers 2..10 subject sections (30 Qs each = 270 Qs)
 * Passages are kept strictly intact within a single slot and never split across tests.
 */
function buildDisjointSubjectSlots(
  subjectId: Paper1SubjectId,
  allQuestions: MCQQuestion[]
): MCQQuestion[][] {
  const seenIds = new Set<string>();
  const seenTexts = new Set<string>();
  const passageMap = new Map<string, MCQQuestion[]>();
  const standaloneRaw: MCQQuestion[] = [];

  for (const q of allQuestions) {
    if (q.subjectId !== subjectId) continue;
    if (q.level !== 'both' && q.level !== 'primary') continue;
    // Reserve the 150 official 2025 Paper I questions for Full Paper 1
    if (q.id.startsWith('mtet25_p1_')) continue;

    const norm = q.questionText.trim().toLowerCase();
    if (seenIds.has(q.id) || seenTexts.has(norm)) continue;
    seenIds.add(q.id);
    seenTexts.add(norm);

    if (q.passage && q.passage.trim().length > 0) {
      const pKey = q.passage.trim();
      const group = passageMap.get(pKey) || [];
      group.push(q);
      passageMap.set(pKey, group);
    } else {
      standaloneRaw.push(q);
    }
  }

  const standalone = interleaveByChapter(standaloneRaw);
  const passageBuckets: MCQQuestion[][] = Array.from(
    { length: TOTAL_DISJOINT_SLOTS },
    () => []
  );

  // Assign complete passage groups across buckets without exceeding 16 passage Qs per test
  const sortedGroups = [...passageMap.values()].sort((a, b) => b.length - a.length);
  for (const group of sortedGroups) {
    if (group.length > 20) continue; // safety guard
    // Pick the bucket with the fewest passage questions (and <= 16 total after adding)
    let bestIdx = -1;
    let minLen = Infinity;
    for (let i = 0; i < TOTAL_DISJOINT_SLOTS; i++) {
      const curLen = passageBuckets[i].length;
      if (curLen + group.length <= 16 && curLen < minLen) {
        minLen = curLen;
        bestIdx = i;
      }
    }
    if (bestIdx === -1) {
      // Fallback: pick lightest bucket below 25
      for (let i = 0; i < TOTAL_DISJOINT_SLOTS; i++) {
        const curLen = passageBuckets[i].length;
        if (curLen + group.length <= 25 && curLen < minLen) {
          minLen = curLen;
          bestIdx = i;
        }
      }
    }
    if (bestIdx !== -1) {
      passageBuckets[bestIdx].push(...group);
    }
  }

  let sCursor = 0;
  const slots: MCQQuestion[][] = [];
  const usedInSlots = new Set<string>();

  for (let i = 0; i < TOTAL_DISJOINT_SLOTS; i++) {
    const pQs = passageBuckets[i];
    const neededStandalone = Math.max(0, PAPER1_SUBJECT_TEST_QUESTIONS - pQs.length);
    const chosenStandalone: MCQQuestion[] = [];

    while (chosenStandalone.length < neededStandalone && sCursor < standalone.length) {
      const cand = standalone[sCursor++];
      if (!usedInSlots.has(cand.id)) {
        usedInSlots.add(cand.id);
        chosenStandalone.push(cand);
      }
    }

    for (const pq of pQs) {
      usedInSlots.add(pq.id);
    }

    // Standalone questions first, grouped passage comprehension at the end (matching 2025 pattern)
    const slotQuestions = [...chosenStandalone, ...pQs].slice(0, PAPER1_SUBJECT_TEST_QUESTIONS);
    slots.push(slotQuestions);
  }

  return slots;
}

const SUBJECT_NAMES: Record<Paper1SubjectId, string> = {
  marathi: 'मराठी भाषा',
  english: 'इंग्रजी भाषा',
  cdp: 'बालमानसशास्त्र व अध्यापनशास्त्र',
  maths_p1: 'गणित',
  evs: 'परिसर अभ्यास',
};

export interface Paper1Catalog {
  subjectTests: Record<Paper1SubjectId, Paper1SubjectTestItem[]>;
  fullPapers: Paper1FullPaperItem[];
}

export function buildPaper1Catalog(allQuestions: MCQQuestion[]): Paper1Catalog {
  const slotsBySubject: Record<Paper1SubjectId, MCQQuestion[][]> = {
    marathi: buildDisjointSubjectSlots('marathi', allQuestions),
    english: buildDisjointSubjectSlots('english', allQuestions),
    cdp: buildDisjointSubjectSlots('cdp', allQuestions),
    maths_p1: buildDisjointSubjectSlots('maths_p1', allQuestions),
    evs: buildDisjointSubjectSlots('evs', allQuestions),
  };

  const subjectTests: Record<Paper1SubjectId, Paper1SubjectTestItem[]> = {
    marathi: [],
    english: [],
    cdp: [],
    maths_p1: [],
    evs: [],
  };

  for (const subMeta of PAPER1_SECTIONS) {
    const subId = subMeta.subjectId;
    const subSlots = slotsBySubject[subId];
    for (let t = 0; t < PAPER1_SUBJECT_TESTS_COUNT; t++) {
      const testNo = t + 1;
      const qs = subSlots[t] || [];
      const passageCount = qs.filter((q) => Boolean(q.passage)).length;
      subjectTests[subId].push({
        testNo,
        subjectId: subId,
        title: `${SUBJECT_NAMES[subId]} · सराव टेस्ट ${testNo}`,
        subtitle:
          passageCount > 0
            ? `३० प्रश्न (उतारा/कविता + व्याकरण व अध्यापन)`
            : `३० प्रश्न · ३० गुण · ३० मिनिटे`,
        durationSeconds: 30 * 60,
        questions: qs,
      });
    }
  }

  // Build 10 Full Question Papers (150 Qs / 150 Marks / 150 Mins each)
  const fullPapers: Paper1FullPaperItem[] = [];

  // Paper 1: Exact 2025 MAHA-TET Official Paper I (150 questions in Q1..Q150 order)
  const official2025Map = new Map<string, MCQQuestion>();
  for (const q of allQuestions) {
    if (q.id.startsWith('mtet25_p1_')) {
      official2025Map.set(q.id, q);
    }
  }
  const paper1Questions = MAHA_TET_2025_PAPER_1_QUESTIONS.map(
    (q) => official2025Map.get(q.id) || q
  );

  fullPapers.push({
    paperNo: 1,
    subjectId: 'full_paper_1',
    title: 'पेपर १ सराव प्रश्नपत्रिका १ (२०२५ मूळ प्रश्नपत्रिका)',
    subtitle: '१५० प्रश्न · १५० गुण · १५० मिनिटे · मराठी, इंग्रजी, बालमानस, गणित, परिसर (प्रत्येकी ३०)',
    badgeText: '२०२५ मूळ पॅटर्न संच',
    durationSeconds: 150 * 60,
    questions: paper1Questions,
  });

  // Papers 2..10: Exact 5-section pattern (30+30+30+30+30 = 150) using slots 20..28
  for (let p = 2; p <= PAPER1_FULL_PAPERS_COUNT; p++) {
    const slotIdx = PAPER1_SUBJECT_TESTS_COUNT + (p - 2);
    const assembled: MCQQuestion[] = [];
    for (const sec of PAPER1_SECTIONS) {
      const part = slotsBySubject[sec.subjectId][slotIdx] || [];
      assembled.push(...part);
    }

    fullPapers.push({
      paperNo: p,
      subjectId: `full_paper_${p}`,
      title: `पेपर १ सराव प्रश्नपत्रिका ${p}`,
      subtitle: '१५० प्रश्न · १५० गुण · १५० मिनिटे · ५ विषय (प्रत्येकी ३० प्रश्न)',
      badgeText: '२०२५ पॅटर्ननुसार सराव संच',
      durationSeconds: 150 * 60,
      questions: assembled,
    });
  }

  return { subjectTests, fullPapers };
}
