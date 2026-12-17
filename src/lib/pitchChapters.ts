/**
 * Learn Your Pitch as seven chapters. The chapters only group the existing
 * pitch steps by step_key and add no content. Parts are read only; the one
 * recording is the end-of-chapter video check. A chapter is complete, and the
 * next one opens, when its latest video check reaches the pass mark.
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

/** The owner's pass mark for the end-of-chapter video check. */
export const CHAPTER_PASS_SCORE = 75;

/** Latest chapter video check per chapter number. Only the newest attempt counts. */
export type LatestChapterChecks = ReadonlyMap<number, { score: number }>;

/** True when the latest video check for that chapter is at or above the pass mark. */
export function chapterCheckPassed(latestChecks: LatestChapterChecks, chapterNumber: number): boolean {
  const latest = latestChecks.get(chapterNumber);
  return latest !== undefined && latest.score >= CHAPTER_PASS_SCORE;
}

/** A chapter is complete when its latest video check passed. Passed parts play no role. */
export function chapterComplete(chapter: Pick<PitchChapter, 'number'>, latestChecks: LatestChapterChecks): boolean {
  return chapterCheckPassed(latestChecks, chapter.number);
}

/** Chapter N+1 stays locked until the latest video check of every chapter before it passed. */
export function chapterLocked(
  chapters: Pick<PitchChapter, 'number'>[],
  index: number,
  latestChecks: LatestChapterChecks,
): boolean {
  return chapters.slice(0, index).some((chapter) => !chapterComplete(chapter, latestChecks));
}

/** The line under a locked chapter: what the chapter before it still needs. */
export function chapterLockedLine(
  chapters: Pick<PitchChapter, 'number' | 'title'>[],
  index: number,
  latestChecks: LatestChapterChecks,
): string {
  const previous = chapters[index - 1];
  if (!previous) return '';
  return latestChecks.has(previous.number)
    ? `Pass the Chapter ${previous.number} video check to unlock`
    : `Complete ${previous.title} to unlock`;
}

/** Index of the chapter the person is working on: the first one not complete, else the last. */
export function currentChapterIndex(
  chapters: Pick<PitchChapter, 'number'>[],
  latestChecks: LatestChapterChecks,
): number {
  const index = chapters.findIndex((chapter) => !chapterComplete(chapter, latestChecks));
  return index === -1 ? Math.max(0, chapters.length - 1) : index;
}

/** Learn Your Pitch is complete when the last chapter's latest video check passed. */
export function pitchTrackComplete(latestChecks: LatestChapterChecks): boolean {
  return chapterCheckPassed(latestChecks, PITCH_CHAPTER_COUNT);
}
