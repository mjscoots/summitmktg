/**
 * Learn Your Pitch as six graded sections on one map. The sections only group the
 * existing pitch steps by step_key and add no content. Lessons are read only; the one
 * recording is the end-of-section video check. A section is complete, and the next
 * one opens, when its latest video check reaches the pass mark.
 * The numbers are the ones stored in pitch_chapter_checks and used by the
 * grade-pitch-chapter function, so they never change: 2 was the old Roadmap
 * chapter and stays unused. The map is the page itself, not a chapter.
 */
export interface ChapterStep {
  id: string;
  step_key: string;
}

export interface PitchChapter<S extends ChapterStep = ChapterStep> {
  /** The stored chapter number of the video check. Not a position in the list. */
  number: number;
  title: string;
  steps: S[];
  /** False only for chapters without a video check; they are always open. */
  requiresVideoCheck?: boolean;
}

export interface PitchChapterDefinition {
  number: number;
  title: string;
  keys: string[];
}

export const PITCH_CHAPTERS: PitchChapterDefinition[] = [
  { number: 1, title: 'Intro', keys: ['intro'] },
  { number: 3, title: 'DIY / Fresh', keys: ['fresh-thesis', 'fresh-discovery', 'fresh-service'] },
  { number: 4, title: 'Switchover', keys: ['switch-thesis', 'switch-discovery', 'switch-differences'] },
  { number: 5, title: 'Price sheet and Close', keys: ['fresh-pricing', 'fresh-price-sheet', 'switch-pricing', 'switch-price-sheet', 'close'] },
  { number: 6, title: 'Backyard', keys: ['yes-address-close', 'acknowledge', 'move', 'backyard-rapport', 'hot-buttons', 'build-value', 'urgency', 'price-drop', 'reclose'] },
  { number: 7, title: 'Objections and New closes', keys: ['objections', 'new-closes'] },
];

/** How many graded sections the map has. */
export const PITCH_CHAPTER_COUNT = PITCH_CHAPTERS.length;

/** The stored number of the last section; passing its video check completes Learn Your Pitch. */
export const PITCH_LAST_CHAPTER_NUMBER = PITCH_CHAPTERS[PITCH_CHAPTERS.length - 1].number;

/** The question that ends the Intro and splits the pitch two ways. */
export const PITCH_FORK_QUESTION = 'Do you guys have someone, or not yet?';

/** The two answers at the fork, with the lesson that holds the rep's next line and the exact fallback. */
export const PITCH_FORK_ANSWERS: Record<PitchPath, { answer: string; stepKey: string; fallback: string }> = {
  fresh: { answer: '"Not yet" or "I do it myself"', stepKey: 'fresh-thesis', fallback: "Perfect, that's exactly why I'm here." },
  switchover: {
    answer: '"Yeah, we have someone"',
    stepKey: 'switch-thesis',
    fallback: 'I know for most the neighbors they were using Terminix or Orkin, who did you guys end up with?',
  },
};

/**
 * The rep's first spoken line of a lesson script: the first line that is not a
 * parenthetical cue, without any cue at its end. Returns the fallback when the
 * script is missing or holds no spoken line. Never writes a new line.
 */
export function firstSpokenLine(scriptMd: string | null | undefined, fallback: string): string {
  for (const raw of (scriptMd ?? '').replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trim();
    if (!line || /^\([^)]*\)$/.test(line) || /^#{1,6}\s/.test(line) || /^\*\*[^*]+\*\*$/.test(line)) continue;
    const spoken = line.replace(/^\([^)]*\)\s*/, '').replace(/(\s*\([^)]*\))+$/, '').trim();
    if (spoken) return spoken;
  }
  return fallback;
}

/** Which side of the split a part belongs to, after "Do you guys have someone, or not yet?". */
export type PitchPath = 'fresh' | 'switchover';

const FRESH_KEYS = ['fresh-thesis', 'fresh-discovery', 'fresh-service', 'fresh-pricing', 'fresh-price-sheet'];
const SWITCHOVER_KEYS = ['switch-thesis', 'switch-discovery', 'switch-differences', 'switch-pricing', 'switch-price-sheet'];

export function getPitchStepPath(stepKey: string): PitchPath | null {
  if (FRESH_KEYS.includes(stepKey)) return 'fresh';
  if (SWITCHOVER_KEYS.includes(stepKey)) return 'switchover';
  return null;
}

/** One set of path colors for the map and the lessons. */
export const PITCH_PATH_STYLES: Record<PitchPath, {
  label: string; shortLabel: string; hex: string; text: string; dot: string; bar: string; pill: string; cardBorder: string; ring: string; node: string;
}> = {
  fresh: {
    label: 'DIY / Fresh',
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
    label: 'Switchover',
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

/** Groups the active steps into the six sections. Unlisted steps close out the last section. */
export function buildPitchChapters<S extends ChapterStep>(steps: S[]): PitchChapter<S>[] {
  const listed = new Set(PITCH_CHAPTERS.flatMap((chapter) => chapter.keys));
  const chapters: PitchChapter<S>[] = PITCH_CHAPTERS.map((chapter) => ({
    number: chapter.number,
    title: chapter.title,
    requiresVideoCheck: true,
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
 * A section stays locked until the latest video check of every section before it passed,
 * in map order: Intro, DIY / Fresh, Switchover, Price sheet and Close, Backyard, Objections and New closes.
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
    ? `Pass the ${previous.title} video check to unlock`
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

/**
 * The four states a first-year rep sees on the map. A rep can read one section ahead of the
 * one they are working on, never two; the video check of a section read ahead stays locked.
 */
export type ChapterState = 'passed' | 'working' | 'reading-ahead' | 'locked';

export const CHAPTER_STATE_LABELS: Record<ChapterState, string> = {
  passed: 'Passed',
  working: 'Working on it',
  'reading-ahead': 'Reading ahead',
  locked: 'Locked',
};

export function chapterState(
  chapters: GateChapter[],
  index: number,
  latestChecks: LatestChapterChecks,
): ChapterState {
  const chapter = chapters[index];
  if (chapter && chapterComplete(chapter, latestChecks)) return 'passed';
  const current = currentChapterIndex(chapters, latestChecks);
  if (index === current) return 'working';
  if (index === current + 1) return 'reading-ahead';
  return 'locked';
}

/** Lessons can be opened in a passed section, the one being worked on, and the one after it. */
export function chapterReadable(
  chapters: GateChapter[],
  index: number,
  latestChecks: LatestChapterChecks,
): boolean {
  return chapterState(chapters, index, latestChecks) !== 'locked';
}

/** The line under a section whose lessons are closed: the section two before it has to pass first. */
export function chapterReadLockedLine(
  chapters: (GateChapter & Pick<PitchChapter, 'title'>)[],
  index: number,
  latestChecks: LatestChapterChecks,
): string {
  return chapterLockedLine(chapters, index - 1, latestChecks);
}

/** The line under a section read ahead: its lessons are open, its video check is not yet. */
export function readingAheadLine(
  chapters: (GateChapter & Pick<PitchChapter, 'title'>)[],
  index: number,
): string {
  const previous = chapters.slice(0, index).reverse().find(hasVideoCheck);
  return previous
    ? `Read ahead now. Pass the ${previous.title} video check to record this one.`
    : 'Read ahead now.';
}

/** Learn Your Pitch is complete when the last chapter's latest video check passed. */
export function pitchTrackComplete(latestChecks: LatestChapterChecks): boolean {
  return chapterCheckPassed(latestChecks, PITCH_LAST_CHAPTER_NUMBER);
}
