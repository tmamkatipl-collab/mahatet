import { MCQQuestion } from '../types';

export type Paper2Stream = 'science_math' | 'social_science';
export type Paper2SubjectId =
  | 'marathi'
  | 'english'
  | 'cdp'
  | 'maths_p2'
  | 'science'
  | 'social_science';

export interface PaperSectionMeta {
  subjectId: string;
  label: string;
  shortLabel: string;
  startIdx: number; // 0-based inclusive
  endIdx: number; // 0-based exclusive
  questionCount: number;
}

export const PAPER2_SM_SECTIONS: PaperSectionMeta[] = [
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
    subjectId: 'maths_p2',
    label: 'विभाग ४ · गणित (इयत्ता ६ ते ८ वी)',
    shortLabel: 'गणित (पेपर २)',
    startIdx: 90,
    endIdx: 120,
    questionCount: 30,
  },
  {
    subjectId: 'science',
    label: 'विभाग ५ · सामान्य विज्ञान (इयत्ता ६ ते ८ वी)',
    shortLabel: 'सामान्य विज्ञान',
    startIdx: 120,
    endIdx: 150,
    questionCount: 30,
  },
];

export const PAPER2_SS_SECTIONS: PaperSectionMeta[] = [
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
    subjectId: 'social_science',
    label: 'विभाग ४ · सामाजिक शास्त्रे (इतिहास, भूगोल व नागरिकशास्त्र)',
    shortLabel: 'सामाजिक शास्त्रे',
    startIdx: 90,
    endIdx: 150,
    questionCount: 60,
  },
];

export function getPaper2SectionsForStream(stream: Paper2Stream): PaperSectionMeta[] {
  return stream === 'social_science' ? PAPER2_SS_SECTIONS : PAPER2_SM_SECTIONS;
}

export function getPaper2SectionsBySubjectId(subjectId: string): PaperSectionMeta[] {
  if (subjectId.startsWith('p2_full_ss_')) return PAPER2_SS_SECTIONS;
  return PAPER2_SM_SECTIONS;
}

export interface Paper2TopicWeightage {
  topic: string;
  weightage: string;
  keyFocus: string;
}

export interface Paper2SubjectPattern {
  subjectId: Paper2SubjectId;
  name: string;
  marks: number;
  questions: number;
  pedagogySplit: string;
  referenceLevel: string;
  topics: Paper2TopicWeightage[];
}

export const PAPER2_PATTERN_BLUEPRINT = {
  examTitle: 'महा-TET पेपर २ (उच्च प्राथमिक स्तर : इयत्ता ६ वी ते ८ वी)',
  overview: {
    totalQuestions: 150,
    totalMarks: 150,
    durationMinutes: 150,
    negativeMarking: 'नाही (० नकारात्मक गुण)',
    qualifyingOpen: '६०% (किमान ९० / १५० गुण)',
    qualifyingReserved: '५५% (किमान ८३ / १५० गुण)',
    syllabusBase:
      'महाराष्ट्र राज्य पाठ्यपुस्तक मंडळ (बालभारती इयत्ता ६ ते ८ वी व संदर्भ ९-१० वी) आणि NCERT अभ्यासक्रम',
  },
  streams: [
    {
      stream: 'science_math' as Paper2Stream,
      title: 'गट अ : गणित व विज्ञान शिक्षक (Maths & Science)',
      subtitle: 'विज्ञान/गणित पदवी व बी.एड./डी.एल.एड. उमेदवारांसाठी',
      sections: [
        { name: 'प्रथम भाषा (मराठी)', questions: 30, marks: 30, split: 'आशय २० + अध्यापन १०' },
        { name: 'द्वितीय भाषा (इंग्रजी)', questions: 30, marks: 30, split: 'उतारे/व्याकरण २० + अध्यापन १०' },
        { name: 'बालमानसशास्त्र व अध्यापनशास्त्र (११ ते १४ वयोगट)', questions: 30, marks: 30, split: 'विकास, समावेशक व अध्ययन ३०' },
        { name: 'गणित (इयत्ता ६ ते ८ वी)', questions: 30, marks: 30, split: 'आशय २० + गणित अध्यापन १०' },
        { name: 'सामान्य विज्ञान (इयत्ता ६ ते ८ वी)', questions: 30, marks: 30, split: 'भौतिक/रसायन/जीव २० + अध्यापन १०' },
      ],
    },
    {
      stream: 'social_science' as Paper2Stream,
      title: 'गट ब : सामाजिक शास्त्रे शिक्षक (Social Sciences)',
      subtitle: 'कला/वाणिज्य/सामाजिक शास्त्रे पदवी उमेदवारांसाठी',
      sections: [
        { name: 'प्रथम भाषा (मराठी)', questions: 30, marks: 30, split: 'आशय २० + अध्यापन १०' },
        { name: 'द्वितीय भाषा (इंग्रजी)', questions: 30, marks: 30, split: 'उतारे/व्याकरण २० + अध्यापन १०' },
        { name: 'बालमानसशास्त्र व अध्यापनशास्त्र (११ ते १४ वयोगट)', questions: 30, marks: 30, split: 'विकास, समावेशक व अध्ययन ३०' },
        { name: 'सामाजिक शास्त्रे (इतिहास, भूगोल, ना.शास्त्र व अर्थशास्त्र)', questions: 60, marks: 60, split: 'आशय ४०-४५ + अध्यापन १५-२०' },
      ],
    },
  ],
  subjectPatterns: [
    {
      subjectId: 'maths_p2',
      name: 'गणित (पेपर २ · ६ ते ८ वी)',
      marks: 30,
      questions: 30,
      pedagogySplit: '२० आशय आधारित प्रश्न + १० गणित अध्यापनशास्त्र',
      referenceLevel: 'इयत्ता ६ ते ८ वी राज्य मंडळ + NCERT (काठिण्य पातळी १० वी पर्यंत)',
      topics: [
        {
          topic: 'संख्यापद्धती, घातांक व करणी',
          weightage: '४–५ प्रश्न',
          keyFocus: 'परिमेय-अपरिमेय संख्या, विभाज्यता, मसावि-लसावि, वर्ग-घन, घातांक नियम',
        },
        {
          topic: 'बीजगणित व एकचल/द्विचल समीकरणे',
          weightage: '५–६ प्रश्न',
          keyFocus: 'बैजिक राशी, नित्यसमानता, अवयव पाडणे, एकचल समीकरणे, वर्गसमीकरण मुळे',
        },
        {
          topic: 'व्यावहारिक गणित (गुणोत्तर, नफा-तोटा, व्याज)',
          weightage: '५–६ प्रश्न',
          keyFocus: 'शेकडेवारी, सरळ व चक्रवाढ व्याज, काळ-काम-वेग, प्रमाण व चलन',
        },
        {
          topic: 'भूमिती, क्षेत्रमिती व सांख्यिकी',
          weightage: '५–६ प्रश्न',
          keyFocus: 'त्रिकोण-वर्तुळ-समांतरभुज गुणधर्म, पायथागोरस, पृष्ठफळ-घनफळ, मध्य-मध्यक-बहुलक व संभाव्यता',
        },
        {
          topic: 'उच्च प्राथमिक गणित अध्यापनशास्त्र',
          weightage: '८–१० प्रश्न',
          keyFocus: 'वॅन हिएल भूमिती स्तर, निदानात्मक-उपचारात्मक अध्यापन, त्रुटी विश्लेषण, NCF २००५ ध्येये',
        },
      ],
    },
    {
      subjectId: 'science',
      name: 'सामान्य विज्ञान (६ ते ८ वी)',
      marks: 30,
      questions: 30,
      pedagogySplit: '२० आशय आधारित प्रश्न + १० विज्ञान अध्यापनशास्त्र',
      referenceLevel: 'इयत्ता ६ ते ८ वी सामान्य विज्ञान (अभ्यास सखोलता ९-१० वी स्तर)',
      topics: [
        {
          topic: 'भौतिकशास्त्र (गती, बल, ऊर्जा, प्रकाश व विद्युत)',
          weightage: '७–८ प्रश्न',
          keyFocus: 'न्यूटनचे नियम, दाब व आर्किमिडीज, उष्णता, आरसे-भिंगे, ध्वनी, विद्युत परिपथ व चुंबकत्व',
        },
        {
          topic: 'रसायनशास्त्र (पदार्थ, आम्ल-आम्लारी, धातू व अभिक्रिया)',
          weightage: '६–७ प्रश्न',
          keyFocus: 'भौतिक-रासायनिक बदल, अणुसंरचना, संयुगे-मिश्रणे, पृथक्करण पद्धती, दहन व ज्वाला, गंजणे',
        },
        {
          topic: 'जीवशास्त्र (पेशी, मानवी संस्था, रोग व पर्यावरण)',
          weightage: '७–८ प्रश्न',
          keyFocus: 'पेशी अंगके, पचन-श्वसन-रक्ताभिसरण, सूक्ष्मजीव, जीवनसत्त्वे व रोग, प्रकाशसंश्लेषण, परिसंस्था',
        },
        {
          topic: 'विज्ञान अध्यापनशास्त्र व वैज्ञानिक दृष्टिकोन',
          weightage: '८–१० प्रश्न',
          keyFocus: 'शोध व प्रकल्प पद्धती, प्रयोगशाळा कौशल्ये, वैज्ञानिक प्रक्रिया कौशल्ये, गैरसमज निवारण',
        },
      ],
    },
    {
      subjectId: 'social_science',
      name: 'सामाजिक शास्त्रे (६ ते ८ वी)',
      marks: 60,
      questions: 60,
      pedagogySplit: '४०–४५ आशय आधारित प्रश्न + १५–२० सामाजिक शास्त्र अध्यापनशास्त्र',
      referenceLevel: 'इयत्ता ६ ते ८ वी इतिहास, भूगोल, नागरिकशास्त्र (महाराष्ट्र + NCERT)',
      topics: [
        {
          topic: 'इतिहास (प्राचीन, मध्ययुगीन, आधुनिक व महाराष्ट्र)',
          weightage: '१५–१८ प्रश्न',
          keyFocus: 'हडप्पा, मौर्य, गुप्त, सातवाहन-राष्ट्रकूट, शिवकाळ, समाजसुधारक, १८५७ ते स्वातंत्र्यसंग्राम व संयुक्त महाराष्ट्र',
        },
        {
          topic: 'भूगोल (पृथ्वी, हवामान, भारत व महाराष्ट्र भूगोल)',
          weightage: '१५–१७ प्रश्न',
          keyFocus: 'अक्षवृत्त-रेखांश, ऋतुचक्र, वारे व महासागर प्रवाह, खडक व मृदा, महाराष्ट्राचे प्राकृतिक विभाग, नद्या व पिके',
        },
        {
          topic: 'नागरिकशास्त्र, संविधान व प्राथमिक अर्थशास्त्र',
          weightage: '१२–१५ प्रश्न',
          keyFocus: 'मूलभूत हक्क व प्राधिलेख, संसद, राष्ट्रपती, न्यायपालिका, ७३-७४ वी दुरुस्ती व पंचायत राज, आरबीआय, कर व ग्राहक हक्क',
        },
        {
          topic: 'सामाजिक शास्त्रे अध्यापनशास्त्र',
          weightage: '१५–१८ प्रश्न',
          keyFocus: 'प्राथमिक-द्वितीयक स्रोत, समयरेषा, नकाशा वाचन, अभिरूप संसद, क्षेत्रभेट, चिकित्सक चिंतन व पोर्टफोलिओ',
        },
      ],
    },
  ] as Paper2SubjectPattern[],
  studyTips: [
    '११ ते १४ वयोगटातील विद्यार्थ्यांचे संज्ञानात्मक व भावनिक मानसशास्त्र लक्षात घेऊन बालमानसशास्त्र व अध्यापनशास्त्राचे प्रश्न सोडवा.',
    'कोणतीही नकारात्मक गुणपद्धती नसल्याने सर्व १५० प्रश्न पूर्ण करणे अनिवार्य आहे; प्रथम सोपे व खात्रीशीर प्रश्न सोडवा.',
    'गणित-विज्ञानात इयत्ता ६ ते ८ वी मधील सूत्रे व आकृत्यांचा वेगवान सराव करा; सामाजिक शास्त्रांत इतिहास-भूगोल-नागरिकशास्त्र समतोल सांभाळा.',
    'प्रत्येक पूर्ण प्रश्नपत्रिकेनंतर संक्षिप्त OMR उत्तरसूची व सविस्तर स्पष्टीकरण तपासून चुकलेल्या घटकांची उजळणी करा.',
  ],
};

export const PAPER2_SUBJECT_TESTS_COUNT = 10;
export const PAPER2_FULL_PAPERS_PER_STREAM = 5;
export const PAPER2_SUBJECT_TEST_QUESTIONS = 30;
export const PAPER2_FULL_PAPER_QUESTIONS = 150;

export interface Paper2SubjectTestItem {
  testNo: number;
  subjectId: Paper2SubjectId;
  title: string;
  subtitle: string;
  durationSeconds: number;
  questions: MCQQuestion[];
}

export interface Paper2FullPaperItem {
  paperNo: number;
  stream: Paper2Stream;
  subjectId: string; // e.g., 'p2_full_sm_1' .. 'p2_full_sm_5', 'p2_full_ss_1' .. 'p2_full_ss_5'
  title: string;
  subtitle: string;
  badgeText: string;
  durationSeconds: number;
  questions: MCQQuestion[];
}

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
 * Partitions a subject's eligible pool into `totalSlots` strictly disjoint 30-question sets.
 * Keeps comprehension passages together within a single slot.
 */
function buildDisjointSlots(
  subjectId: Paper2SubjectId,
  allQuestions: MCQQuestion[],
  totalSlots: number,
  options?: { preferSecondaryFirst?: boolean }
): MCQQuestion[][] {
  const seenIds = new Set<string>();
  const seenContent = new Set<string>();
  const passageMap = new Map<string, MCQQuestion[]>();
  const standaloneRaw: MCQQuestion[] = [];

  for (const q of allQuestions) {
    if (q.subjectId !== subjectId) continue;
    if (q.level !== 'secondary' && q.level !== 'both') continue;
    if (q.id.startsWith('mtet25_p1_')) continue;

    const contentKey = `${(q.passage || '').trim()}::${q.questionText.trim().toLowerCase()}::${q.options.join('|')}`;
    if (seenIds.has(q.id) || seenContent.has(contentKey)) continue;
    seenIds.add(q.id);
    seenContent.add(contentKey);

    if (q.passage && q.passage.trim().length > 0) {
      const pKey = q.passage.trim();
      const group = passageMap.get(pKey) || [];
      group.push(q);
      passageMap.set(pKey, group);
    } else {
      standaloneRaw.push(q);
    }
  }

  let standalone = interleaveByChapter(standaloneRaw);
  if (options?.preferSecondaryFirst) {
    // Prioritize Paper 2 specific or newer questions while still including full eligible pool
    const p2Extra = standalone.filter((q) => q.id.startsWith('p2_ex_'));
    const other = standalone.filter((q) => !q.id.startsWith('p2_ex_'));
    // Interleave p2Extra evenly with other so every test has fresh + core PYQs
    const merged: MCQQuestion[] = [];
    const maxLen = Math.max(p2Extra.length, other.length);
    for (let i = 0; i < maxLen; i++) {
      if (i < p2Extra.length) merged.push(p2Extra[i]);
      if (i < other.length) merged.push(other[i]);
    }
    standalone = merged;
  }

  const passageBuckets: MCQQuestion[][] = Array.from({ length: totalSlots }, () => []);
  const sortedGroups = [...passageMap.values()].sort((a, b) => b.length - a.length);

  for (const group of sortedGroups) {
    if (group.length > 22) continue;
    let bestIdx = -1;
    let minLen = Infinity;
    for (let i = 0; i < totalSlots; i++) {
      const curLen = passageBuckets[i].length;
      if (curLen + group.length <= 18 && curLen < minLen) {
        minLen = curLen;
        bestIdx = i;
      }
    }
    if (bestIdx === -1) {
      for (let i = 0; i < totalSlots; i++) {
        const curLen = passageBuckets[i].length;
        if (curLen + group.length <= 26 && curLen < minLen) {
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
  const usedIds = new Set<string>();

  for (let i = 0; i < totalSlots; i++) {
    const pQs = passageBuckets[i];
    const neededStandalone = Math.max(0, PAPER2_SUBJECT_TEST_QUESTIONS - pQs.length);
    const chosenStandalone: MCQQuestion[] = [];

    while (chosenStandalone.length < neededStandalone && sCursor < standalone.length) {
      const cand = standalone[sCursor++];
      if (!usedIds.has(cand.id)) {
        usedIds.add(cand.id);
        chosenStandalone.push(cand);
      }
    }
    for (const pq of pQs) usedIds.add(pq.id);

    slots.push([...chosenStandalone, ...pQs].slice(0, PAPER2_SUBJECT_TEST_QUESTIONS));
  }

  return slots;
}

const PAPER2_SUBJECT_NAMES: Record<Paper2SubjectId, string> = {
  marathi: 'मराठी भाषा',
  english: 'इंग्रजी भाषा',
  cdp: 'बालमानसशास्त्र व अध्यापनशास्त्र',
  maths_p2: 'गणित (पेपर २)',
  science: 'सामान्य विज्ञान',
  social_science: 'सामाजिक शास्त्रे',
};

export interface Paper2Catalog {
  subjectTests: Record<Paper2SubjectId, Paper2SubjectTestItem[]>;
  fullPapers: Record<Paper2Stream, Paper2FullPaperItem[]>;
}

export function buildPaper2Catalog(allQuestions: MCQQuestion[]): Paper2Catalog {
  // Common subjects need 10 Subject Tests + 5 SM Full Papers + 5 SS Full Papers = 20 disjoint slots
  const marathiSlots = buildDisjointSlots('marathi', allQuestions, 20);
  const englishSlots = buildDisjointSlots('english', allQuestions, 20);
  const cdpSlots = buildDisjointSlots('cdp', allQuestions, 20);

  // Maths P2 & Science need 10 Subject Tests + 5 SM Full Papers = 15 disjoint slots
  const mathsP2Slots = buildDisjointSlots('maths_p2', allQuestions, 15, {
    preferSecondaryFirst: true,
  });
  const scienceSlots = buildDisjointSlots('science', allQuestions, 15, {
    preferSecondaryFirst: true,
  });

  // Social Sciences needs 10 Subject Tests (30 Qs) + 5 SS Full Papers (60 Qs = 10 slots) = 20 disjoint slots
  const sstSlots = buildDisjointSlots('social_science', allQuestions, 20, {
    preferSecondaryFirst: true,
  });

  const slotsBySubject: Record<Paper2SubjectId, MCQQuestion[][]> = {
    marathi: marathiSlots,
    english: englishSlots,
    cdp: cdpSlots,
    maths_p2: mathsP2Slots,
    science: scienceSlots,
    social_science: sstSlots,
  };

  const subjectTests: Record<Paper2SubjectId, Paper2SubjectTestItem[]> = {
    marathi: [],
    english: [],
    cdp: [],
    maths_p2: [],
    science: [],
    social_science: [],
  };

  for (const subId of Object.keys(slotsBySubject) as Paper2SubjectId[]) {
    const subSlots = slotsBySubject[subId];
    for (let t = 0; t < PAPER2_SUBJECT_TESTS_COUNT; t++) {
      const testNo = t + 1;
      const qs = subSlots[t] || [];
      const hasPassage = qs.some((q) => Boolean(q.passage));
      subjectTests[subId].push({
        testNo,
        subjectId: subId,
        title: `${PAPER2_SUBJECT_NAMES[subId]} · सराव चाचणी ${testNo}`,
        subtitle: hasPassage
          ? `३० प्रश्न (उतारा/कविता + व्याकरण व अध्यापन) · ३० मिनिटे`
          : `३० प्रश्न · ३० गुण · ३० मिनिटे (६ ते ८ वी पॅटर्न)`,
        durationSeconds: 30 * 60,
        questions: qs,
      });
    }
  }

  // 5 Full Papers for Science & Mathematics stream (slots 10..14)
  const smFullPapers: Paper2FullPaperItem[] = [];
  for (let p = 1; p <= PAPER2_FULL_PAPERS_PER_STREAM; p++) {
    const slotIdx = PAPER2_SUBJECT_TESTS_COUNT + (p - 1); // 10..14
    const assembled: MCQQuestion[] = [
      ...(marathiSlots[slotIdx] || []),
      ...(englishSlots[slotIdx] || []),
      ...(cdpSlots[slotIdx] || []),
      ...(mathsP2Slots[slotIdx] || []),
      ...(scienceSlots[slotIdx] || []),
    ];

    smFullPapers.push({
      paperNo: p,
      stream: 'science_math',
      subjectId: `p2_full_sm_${p}`,
      title: `पेपर २ (गणित व विज्ञान) प्रश्नपत्रिका ${p}`,
      subtitle: '१५० प्रश्न · १५० गुण · १५० मिनिटे · मराठी, इंग्रजी, बालमानस, गणित व विज्ञान (प्रत्येकी ३०)',
      badgeText: p === 1 ? 'पेपर २ मॉडेल संच १' : `६ ते ८ वी पूर्ण संच ${p}`,
      durationSeconds: 150 * 60,
      questions: assembled,
    });
  }

  // 5 Full Papers for Social Sciences stream (common slots 15..19, SST slots 10+11 .. 18+19)
  const ssFullPapers: Paper2FullPaperItem[] = [];
  for (let p = 1; p <= PAPER2_FULL_PAPERS_PER_STREAM; p++) {
    const commonSlotIdx = PAPER2_SUBJECT_TESTS_COUNT + PAPER2_FULL_PAPERS_PER_STREAM + (p - 1); // 15..19
    const sstSlotA = PAPER2_SUBJECT_TESTS_COUNT + (p - 1) * 2; // 10, 12, 14, 16, 18
    const sstSlotB = sstSlotA + 1; // 11, 13, 15, 17, 19

    // Order SST 60 questions cleanly by chapter (History -> Geography -> Civics & Pedagogy)
    const sst60 = [...(sstSlots[sstSlotA] || []), ...(sstSlots[sstSlotB] || [])].sort(
      (a, b) => (a.chapterNo || 1) - (b.chapterNo || 1)
    );

    const assembled: MCQQuestion[] = [
      ...(marathiSlots[commonSlotIdx] || []),
      ...(englishSlots[commonSlotIdx] || []),
      ...(cdpSlots[commonSlotIdx] || []),
      ...sst60,
    ];

    ssFullPapers.push({
      paperNo: p,
      stream: 'social_science',
      subjectId: `p2_full_ss_${p}`,
      title: `पेपर २ (सामाजिक शास्त्रे) प्रश्नपत्रिका ${p}`,
      subtitle: '१५० प्रश्न · १५० गुण · १५० मिनिटे · भाषा-बालमानस ९० + सामाजिक शास्त्रे ६०',
      badgeText: p === 1 ? 'सामाजिक शास्त्रे मॉडेल संच १' : `६ ते ८ वी पूर्ण संच ${p}`,
      durationSeconds: 150 * 60,
      questions: assembled,
    });
  }

  return {
    subjectTests,
    fullPapers: {
      science_math: smFullPapers,
      social_science: ssFullPapers,
    },
  };
}
