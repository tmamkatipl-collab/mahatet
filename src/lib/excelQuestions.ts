import { readSheet } from 'read-excel-file/browser';
import writeXlsxFile, { type Row } from 'write-excel-file/browser';
import { SUBJECTS } from '../data/curriculum';
import { MCQQuestion, SubjectId } from '../types';

const VALID_SUBJECTS: SubjectId[] = [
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

export interface ParsedExcelResult {
  validQuestions: Omit<MCQQuestion, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>[];
  errors: string[];
}

export async function exportQuestionsToExcel(
  questions: MCQQuestion[],
  fileName = 'mahatet-questions.xlsx'
): Promise<void> {
  const headerRow: Row = [
    { value: 'level', fontWeight: 'bold' },
    { value: 'subjectId', fontWeight: 'bold' },
    { value: 'chapterNo', fontWeight: 'bold' },
    { value: 'chapterTitle', fontWeight: 'bold' },
    { value: 'questionText', fontWeight: 'bold' },
    { value: 'optionA', fontWeight: 'bold' },
    { value: 'optionB', fontWeight: 'bold' },
    { value: 'optionC', fontWeight: 'bold' },
    { value: 'optionD', fontWeight: 'bold' },
    { value: 'correctIndex', fontWeight: 'bold' },
    { value: 'difficulty', fontWeight: 'bold' },
    { value: 'explanation', fontWeight: 'bold' },
  ];

  const dataRows: Row[] = questions.map((q) => [
    { type: String, value: q.level },
    { type: String, value: q.subjectId },
    { type: Number, value: q.chapterNo },
    { type: String, value: q.chapterTitle },
    { type: String, value: q.questionText },
    { type: String, value: q.options[0] || '' },
    { type: String, value: q.options[1] || '' },
    { type: String, value: q.options[2] || '' },
    { type: String, value: q.options[3] || '' },
    { type: Number, value: q.correctIndex },
    { type: String, value: q.difficulty },
    { type: String, value: q.explanation || '' },
  ]);

  await writeXlsxFile([headerRow, ...dataRows], {
    sheet: 'TET_MCQs',
  }).toFile(fileName);
}

export async function downloadSampleExcelTemplate(): Promise<void> {
  const sampleRows: MCQQuestion[] = [
    {
      id: 'sample_1',
      level: 'both',
      subjectId: 'cdp',
      chapterNo: 1,
      chapterTitle: 'वाढ, विकास व बालविकासाची तत्त्वे',
      questionText: 'बालकांच्या मानसिक विकासावर कोणता घटक प्रामुख्याने प्रभाव पाडतो?',
      options: ['आनुवंशिकता व परिसर', 'केवळ हवामान', 'केवळ खेळणी', 'फक्त उंची'],
      correctIndex: 0,
      difficulty: 'easy',
      explanation: 'बालकाचा विकास हा आनुवंशिकता आणि परिसर या दोन्ही घटकांच्या परस्परसंबंधातून होतो.',
    },
    {
      id: 'sample_2',
      level: 'secondary',
      subjectId: 'science',
      chapterNo: 2,
      chapterTitle: 'रसायनशास्त्र — अणू, मूलद्रव्ये व अभिक्रिया',
      questionText: 'पाण्याचे रासायनिक सूत्र कोणते आहे?',
      options: ['CO2', 'H2O', 'NaCl', 'O2'],
      correctIndex: 1,
      difficulty: 'medium',
      explanation: 'पाण्याच्या एका रेणूमध्ये हायड्रोजनचे दोन अणू आणि ऑक्सिजनचा एक अणू (H2O) असतो.',
    },
  ];
  await exportQuestionsToExcel(sampleRows, 'mahatet-sample-template.xlsx');
}

function normalizeLevel(raw: unknown): 'primary' | 'secondary' | 'both' | null {
  const s = String(raw ?? '').trim().toLowerCase();
  if (s === 'primary' || s === 'प्राथमिक') return 'primary';
  if (s === 'secondary' || s === 'माध्यमिक') return 'secondary';
  if (s === 'both' || s === 'दोन्ही') return 'both';
  return null;
}

function normalizeDifficulty(raw: unknown): 'easy' | 'medium' | 'hard' {
  const s = String(raw ?? '').trim().toLowerCase();
  if (s === 'hard' || s === 'कठीण') return 'hard';
  if (s === 'medium' || s === 'मध्यम') return 'medium';
  return 'easy';
}

function normalizeCorrectIndex(raw: unknown): 0 | 1 | 2 | 3 | null {
  const s = String(raw ?? '').trim().toUpperCase();
  if (s === '0' || s === 'A' || s === 'अ') return 0;
  if (s === '1' || s === 'B' || s === 'ब') return 1;
  if (s === '2' || s === 'C' || s === 'क') return 2;
  if (s === '3' || s === 'D' || s === 'ड') return 3;
  return null;
}

export async function parseQuestionsFromExcel(file: File): Promise<ParsedExcelResult> {
  const rows = await readSheet(file);
  const validQuestions: ParsedExcelResult['validQuestions'] = [];
  const errors: string[] = [];

  if (!rows || rows.length < 2) {
    return {
      validQuestions: [],
      errors: ['Excel फाइलमध्ये किमान शीर्षक ओळ आणि एक प्रश्न ओळ आवश्यक आहे.'],
    };
  }

  // Row 0 is header
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.every((cell) => cell === null || String(cell).trim() === '')) {
      continue;
    }

    const rowNum = i + 1;
    const level = normalizeLevel(row[0]);
    const subRaw = String(row[1] ?? '').trim() as SubjectId;
    const chapterNoRaw = Number(row[2]);
    let chapterTitle = String(row[3] ?? '').trim().slice(0, 120);
    const questionText = String(row[4] ?? '').trim().slice(0, 800);
    const optA = String(row[5] ?? '').trim().slice(0, 300);
    const optB = String(row[6] ?? '').trim().slice(0, 300);
    const optC = String(row[7] ?? '').trim().slice(0, 300);
    const optD = String(row[8] ?? '').trim().slice(0, 300);
    const correctIndex = normalizeCorrectIndex(row[9]);
    const difficulty = normalizeDifficulty(row[10]);
    const explanation = String(row[11] ?? '').trim().slice(0, 1000);

    if (!level) {
      errors.push(`ओळ ${rowNum}: अयोग्य level (primary / secondary / both वापरा).`);
      continue;
    }
    if (!VALID_SUBJECTS.includes(subRaw)) {
      errors.push(`ओळ ${rowNum}: अयोग्य subjectId (${subRaw}).`);
      continue;
    }
    const chapterNo = Number.isInteger(chapterNoRaw) && chapterNoRaw >= 1 && chapterNoRaw <= 20
      ? chapterNoRaw
      : 1;

    if (chapterTitle.length < 2) {
      const subObj = SUBJECTS.find((s) => s.id === subRaw);
      const chapObj = subObj?.chapters.find((c) => c.chapterNo === chapterNo);
      chapterTitle = chapObj?.title || `प्रकरण ${chapterNo}`;
    }

    if (questionText.length < 5) {
      errors.push(`ओळ ${rowNum}: प्रश्न मजकूर किमान ५ अक्षरांचा असावा.`);
      continue;
    }
    if (!optA || !optB || !optC || !optD) {
      errors.push(`ओळ ${rowNum}: चारही पर्याय (optionA ते optionD) आवश्यक आहेत.`);
      continue;
    }
    if (correctIndex === null) {
      errors.push(`ओळ ${rowNum}: correctIndex ० ते ३ (किंवा अ/ब/क/ड) मध्ये असावा.`);
      continue;
    }

    validQuestions.push({
      level,
      subjectId: subRaw,
      chapterNo,
      chapterTitle,
      questionText,
      options: [optA, optB, optC, optD],
      correctIndex,
      difficulty,
      explanation,
      isFreeSample: subRaw === 'cdp' && chapterNo === 1,
    });
  }

  return { validQuestions, errors };
}
