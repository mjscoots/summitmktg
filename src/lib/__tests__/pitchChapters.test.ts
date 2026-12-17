import { describe, expect, test } from 'vitest';
import { CHAPTER_PASS_SCORE, PITCH_CHAPTERS, buildPitchChapters, chapterComplete, chapterLocked, chapterLockedLine, currentChapterIndex, pitchTrackComplete } from '@/lib/pitchChapters';

type Step = { id: string; step_key: string };
const allKeys = PITCH_CHAPTERS.flatMap((chapter) => chapter.keys);
const steps: Step[] = [...allKeys, 'extra-step'].map((key) => ({ id: key, step_key: key }));
type Checks = Map<number, { score: number }>;

describe('pitch chapters', () => {
  test('seven chapters hold every active step and unlisted steps end chapter 7', () => {
    const chapters = buildPitchChapters(steps);
    expect(chapters).toHaveLength(7);
    expect(chapters[0].steps.map((s) => s.step_key)).toEqual(['intro', 'fresh-thesis', 'fresh-discovery']);
    expect(chapters[3].steps.map((s) => s.step_key)).toEqual(['switch-pricing', 'switch-price-sheet', 'close', 'yes-address-close']);
    expect(chapters[6].steps.at(-1)?.step_key).toBe('extra-step');
    expect(chapters.flatMap((c) => c.steps)).toHaveLength(steps.length);
  });

  test('the pass mark for the chapter video check is 75', () => {
    expect(CHAPTER_PASS_SCORE).toBe(75);
  });

  test('a chapter is complete when its latest video check is 75 or higher, with no parts passed', () => {
    const chapters = buildPitchChapters(steps);
    expect(chapterComplete(chapters[0], new Map())).toBe(false);
    expect(chapterComplete(chapters[0], new Map([[1, { score: 74 }]]))).toBe(false);
    expect(chapterComplete(chapters[0], new Map([[1, { score: 75 }]]))).toBe(true);
    expect(chapterComplete(chapters[1], new Map([[1, { score: 90 }]]))).toBe(false);
  });

  test('chapter N+1 unlocks only when chapter N has a latest video check of 75 or more', () => {
    const chapters = buildPitchChapters(steps);
    const checks: Checks = new Map();
    expect(chapterLocked(chapters, 0, checks)).toBe(false);
    expect(chapterLocked(chapters, 1, checks)).toBe(true);
    expect(chapterLockedLine(chapters, 1, checks)).toBe('Complete Intro and Fresh / DIY to unlock');
    expect(currentChapterIndex(chapters, checks)).toBe(0);

    // Latest check under 75: still locked, and the line names the video check.
    checks.set(1, { score: 74 });
    expect(chapterLocked(chapters, 1, checks)).toBe(true);
    expect(chapterLockedLine(chapters, 1, checks)).toBe('Pass the Chapter 1 video check to unlock');
    expect(currentChapterIndex(chapters, checks)).toBe(0);

    // Latest check at 75: chapter 2 opens, chapter 3 stays locked.
    checks.set(1, { score: 75 });
    expect(chapterLocked(chapters, 1, checks)).toBe(false);
    expect(chapterLocked(chapters, 2, checks)).toBe(true);
    expect(currentChapterIndex(chapters, checks)).toBe(1);

    // A later chapter's check does not skip an unfinished one before it.
    expect(chapterLocked(chapters, 3, new Map([[1, { score: 80 }], [3, { score: 95 }]]))).toBe(true);
  });

  test('a failed latest attempt locks the next chapter again', () => {
    const chapters = buildPitchChapters(steps);
    expect(chapterLocked(chapters, 1, new Map([[1, { score: 60 }]]))).toBe(true);
  });

  test('Learn Your Pitch is complete when chapter 7 has a latest video check of 75 or more', () => {
    const chapters = buildPitchChapters(steps);
    const firstSix: Checks = new Map(chapters.slice(0, 6).map((chapter) => [chapter.number, { score: 100 }] as [number, { score: number }]));
    expect(pitchTrackComplete(firstSix)).toBe(false);
    expect(pitchTrackComplete(new Map([...firstSix, [7, { score: 74 }]]))).toBe(false);
    const all: Checks = new Map([...firstSix, [7, { score: 75 }]]);
    expect(pitchTrackComplete(all)).toBe(true);
    expect(currentChapterIndex(chapters, all)).toBe(6);
  });
});
