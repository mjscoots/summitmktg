/**
 * Learn Your Pitch as seven chapters. The chapters only group the existing
 * pitch steps by step_key and add no content. The next chapter opens once every
 * graded part is passed and the latest chapter video check reaches the pass mark.
 */
export interface ChapterStep {
  id: string;
  step_key: string;
}

export interface PitchChapter<S extends ChapterStep = ChapterStep> {
  number: number;
  title: string;
  steps: S[];
}

export const PITCH_CHAPTERS: { title: string; keys: string[] }[] = [
  { title: 'Intro and Fresh / DIY', keys: ['intro', 'fresh-thesis', 'fresh-discovery'] },
  { title: 'Fresh / DIY service and price', keys: ['fresh-service', 'fresh-pricing', 'fresh-price-sheet'] },
  { title: 'Switchover', keys: ['switch-thesis', 'switch-discovery', 'switch-differences'] },
  { title: 'Switchover price and the close', keys: ['switch-pricing', 'switch-price-sheet', 'close', 'yes-address-close'] },
  { title: 'Backyard', keys: ['acknowledge', 'move', 'racking', 'backyard-rapport'] },
  { title: 'Backyard value', keys: ['hot-buttons', 'build-value', 'urgency'] },
  { title: 'Final close and objections', keys: ['price-drop', 'reclose', 'objections', 'new-closes'] },
];

export const PITCH_CHAPTER_COUNT = PITCH_CHAPTERS.length;

/** Groups the active steps into the seven chapters. Unlisted steps close out the last chapter. */
export function buildPitchChapters<S extends ChapterStep>(steps: S[]): PitchChapter<S>[] {
  const listed = new Set(PITCH_CHAPTERS.flatMap((chapter) => chapter.keys));
  const chapters = PITCH_CHAPTERS.map((chapter, index) => ({
    number: index + 1,
    title: chapter.title,
    steps: chapter.keys
      .map((key) => steps.find((step) => step.step_key === key))
      .filter((step): step is S => Boolean(step)),
  }));
  chapters[chapters.length - 1].steps.push(...steps.filter((step) => !listed.has(step.step_key)));
  return chapters;
}

/** A chapter is complete when every graded part in it is passed. */
export function chapterComplete<S extends ChapterStep>(
  chapter: PitchChapter<S>,
  requiresPass: (step: S) => boolean,
  isPassed: (step: S) => boolean,
): boolean {
  return chapter.steps.every((step) => !requiresPass(step) || isPassed(step));
}

/** The owner's pass mark for the end-of-chapter video check. */
export const CHAPTER_PASS_SCORE = 75;

/** Latest chapter video check per chapter number. Only the newest attempt counts. */
export type LatestChapterChecks = ReadonlyMap<number, { score: number }>;

/** True when the latest video check for that chapter is at or above the pass mark. */
export function chapterCheckPassed(latestChecks: LatestChapterChecks, chapterNumber: number): boolean {
  const latest = latestChecks.get(chapterNumber);
  return latest !== undefined && latest.score >= CHAPTER_PASS_SCORE;
}

/** A chapter is finished when every graded part is passed and its latest video check passed. */
function chapterFinished<S extends ChapterStep>(
  chapter: PitchChapter<S>,
  requiresPass: (step: S) => boolean,
  isPassed: (step: S) => boolean,
  latestChecks: LatestChapterChecks,
): boolean {
  return chapterComplete(chapter, requiresPass, isPassed) && chapterCheckPassed(latestChecks, chapter.number);
}

/** Chapter N+1 stays locked until every chapter before it is complete and its latest video check passed. */
export function chapterLocked<S extends ChapterStep>(
  chapters: PitchChapter<S>[],
  index: number,
  requiresPass: (step: S) => boolean,
  isPassed: (step: S) => boolean,
  latestChecks: LatestChapterChecks,
): boolean {
  return chapters.slice(0, index).some((chapter) => !chapterFinished(chapter, requiresPass, isPassed, latestChecks));
}

/** The line under a locked chapter: what the chapter before it still needs. */
export function chapterLockedLine<S extends ChapterStep>(
  chapters: PitchChapter<S>[],
  index: number,
  requiresPass: (step: S) => boolean,
  isPassed: (step: S) => boolean,
): string {
  const previous = chapters[index - 1];
  if (!previous) return '';
  return chapterComplete(previous, requiresPass, isPassed)
    ? `Pass the Chapter ${previous.number} video check to unlock`
    : `Complete ${previous.title} to unlock`;
}

/** Index of the chapter the person is working on: the first one not finished, else the last. */
export function currentChapterIndex<S extends ChapterStep>(
  chapters: PitchChapter<S>[],
  requiresPass: (step: S) => boolean,
  isPassed: (step: S) => boolean,
  latestChecks: LatestChapterChecks,
): number {
  const index = chapters.findIndex((chapter) => !chapterFinished(chapter, requiresPass, isPassed, latestChecks));
  return index === -1 ? Math.max(0, chapters.length - 1) : index;
}

/** Graded parts passed and graded parts in total, for the "2 of 3 parts" counter. */
export function chapterPartCount<S extends ChapterStep>(
  chapter: PitchChapter<S>,
  requiresPass: (step: S) => boolean,
  isPassed: (step: S) => boolean,
): { done: number; total: number } {
  const graded = chapter.steps.filter(requiresPass);
  if (graded.length === 0) return { done: 0, total: chapter.steps.length };
  return { done: graded.filter(isPassed).length, total: graded.length };
}
