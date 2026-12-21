/**
 * Learn Your Pitch as seven chapters. The chapters only group the existing
 * pitch steps by step_key and add no content. Parts are read only; the one
 * recording is the end-of-chapter video check. A chapter is complete, and the
 * next one opens, when its latest video check reaches the pass mark.
 * Chapter 2 is The Roadmap: a map of the whole pitch with no parts and no
 * video check, so it is always open and never gates another chapter.
 */
export interface ChapterStep {
  id: string;
  step_key: string;
}

export interface PitchChapter<S extends ChapterStep = ChapterStep> {
  number: number;
  title: string;
  steps: S[];
  /** The interactive map chapter. It holds no parts. */
  isRoadmap?: boolean;
  /** False only for chapters without a video check; they are always open. */
  requiresVideoCheck?: boolean;
}

export interface PitchChapterDefinition {
  title: string;
  keys: string[];
  isRoadmap?: boolean;
  requiresVideoCheck?: boolean;
}

export const PITCH_CHAPTERS: PitchChapterDefinition[] = [
  { title: 'Intro', keys: ['intro'], requiresVideoCheck: true },
  { title: 'The Roadmap', keys: [], isRoadmap: true, requiresVideoCheck: false },
  { title: 'DIY / Fresh Path', keys: ['fresh-thesis', 'fresh-discovery', 'fresh-service'], requiresVideoCheck: true },
  { title: 'Switchover Path', keys: ['switch-thesis', 'switch-discovery', 'switch-differences'], requiresVideoCheck: true },
  { title: 'Price Sheet and Close', keys: ['fresh-pricing', 'fresh-price-sheet', 'switch-pricing', 'switch-price-sheet', 'close'], requiresVideoCheck: true },
  { title: 'Backyard', keys: ['yes-address-close', 'acknowledge', 'move', 'backyard-rapport', 'hot-buttons', 'build-value', 'urgency', 'price-drop', 'reclose'], requiresVideoCheck: true },
  { title: 'Objections & New Closes', keys: ['objections', 'new-closes'], requiresVideoCheck: true },
];

export const PITCH_CHAPTER_COUNT = PITCH_CHAPTERS.length;

/** Which side of the split a part belongs to, after "Do you guys have someone, or not yet?". */
export type PitchPath = 'fresh' | 'switchover';

const FRESH_KEYS = ['fresh-thesis', 'fresh-discovery', 'fresh-service', 'fresh-pricing', 'fresh-price-sheet'];
const SWITCHOVER_KEYS = ['switch-thesis', 'switch-discovery', 'switch-differences', 'switch-pricing', 'switch-price-sheet'];

export function getPitchStepPath(stepKey: string): PitchPath | null {
  if (FRESH_KEYS.includes(stepKey)) return 'fresh';
  if (SWITCHOVER_KEYS.includes(stepKey)) return 'switchover';
  return null;
}

/** One set of path colors for the Roadmap, the chapter rows and the lessons. */
export const PITCH_PATH_STYLES: Record<PitchPath, {
  label: string; shortLabel: string; hex: string; text: string; dot: string; bar: string; pill: string; cardBorder: string; ring: string; node: string;
}> = {
  fresh: {
    label: 'DIY / Fresh Path',
    shortLabel: 'DIY / Fresh',
    hex: '#10B981',
    text: 'text-emerald-400',
    dot: 'bg-emerald-400',
    bar: 'border-l-2 border-l-emerald-500/60',
    pill: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
    cardBorder: '!border-emerald-500/40 [&.bg-card]:!border-emerald-500/40',
    ring: 'ring-2 ring-emerald-400',
    node: 'border-emerald-500/40 bg-emerald-500/[0.07]',
  },
  switchover: {
    label: 'Switchover Path',
    shortLabel: 'Switchover',
    hex: '#38BDF8',
    text: 'text-sky-400',
    dot: 'bg-sky-400',
    bar: 'border-l-2 border-l-sky-500/60',
    pill: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
    cardBorder: '!border-sky-500/40 [&.bg-card]:!border-sky-500/40',
    ring: 'ring-2 ring-sky-400',
    node: 'border-sky-500/40 bg-sky-500/[0.07]',
  },
};

/** Groups the active steps into the seven chapters. Unlisted steps close out the last chapter. */
export function buildPitchChapters<S extends ChapterStep>(steps: S[]): PitchChapter<S>[] {
  const listed = new Set(PITCH_CHAPTERS.flatMap((chapter) => chapter.keys));
  const chapters: PitchChapter<S>[] = PITCH_CHAPTERS.map((chapter, index) => ({
    number: index + 1,
    title: chapter.title,
    isRoadmap: chapter.isRoadmap === true,
    requiresVideoCheck: chapter.requiresVideoCheck !== false,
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

type GateChapter = Pick<PitchChapter, 'number' | 'requiresVideoCheck'>;
const hasVideoCheck = (chapter: Pick<PitchChapter, 'requiresVideoCheck'>) => chapter.requiresVideoCheck !== false;

/**
 * A chapter stays locked until the latest video check of every video-check chapter before it passed.
 * A chapter without a video check (The Roadmap) is always open and gates nothing, so passing
 * Chapter 1 opens Chapter 3 directly.
 */
export function chapterLocked(
  chapters: GateChapter[],
  index: number,
  latestChecks: LatestChapterChecks,
): boolean {
  if (chapters[index]?.requiresVideoCheck === false) return false;
  return chapters.slice(0, index).filter(hasVideoCheck).some((chapter) => !chapterComplete(chapter, latestChecks));
}

/** The line under a locked chapter: what the video-check chapter before it still needs. */
export function chapterLockedLine(
  chapters: (GateChapter & Pick<PitchChapter, 'title'>)[],
  index: number,
  latestChecks: LatestChapterChecks,
): string {
  const previous = chapters.slice(0, index).reverse().find(hasVideoCheck);
  if (!previous) return '';
  return latestChecks.has(previous.number)
    ? `Pass the Chapter ${previous.number} video check to unlock`
    : `Complete ${previous.title} to unlock`;
}

/** Index of the chapter the person is working on: the first video-check chapter not complete, else the last. */
export function currentChapterIndex(
  chapters: GateChapter[],
  latestChecks: LatestChapterChecks,
): number {
  const index = chapters.findIndex((chapter) => hasVideoCheck(chapter) && !chapterComplete(chapter, latestChecks));
  return index === -1 ? Math.max(0, chapters.length - 1) : index;
}

/** Learn Your Pitch is complete when the last chapter's latest video check passed. */
export function pitchTrackComplete(latestChecks: LatestChapterChecks): boolean {
  return chapterCheckPassed(latestChecks, PITCH_CHAPTER_COUNT);
}
