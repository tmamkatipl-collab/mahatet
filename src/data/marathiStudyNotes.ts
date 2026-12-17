import { ChapterStudyNote, SubjectId } from '../types';
import { MARATHI_STUDY_NOTES_PART1 } from './marathiStudyNotes1';
import { MARATHI_STUDY_NOTES_PART2 } from './marathiStudyNotes2';

export const MARATHI_STUDY_NOTES: ChapterStudyNote[] = [
  ...MARATHI_STUDY_NOTES_PART1,
  ...MARATHI_STUDY_NOTES_PART2,
];

export function getChapterStudyNote(
  subjectId: SubjectId,
  chapterNo: number
): ChapterStudyNote | undefined {
  if (subjectId === 'marathi') {
    return MARATHI_STUDY_NOTES.find((n) => n.chapterNo === chapterNo);
  }
  return undefined;
}
