import { describe, expect, test } from 'vitest';
import { CHAPTER_PASS_SCORE, PITCH_CHAPTERS, buildPitchChapters, chapterComplete, chapterLocked, chapterLockedLine, currentChapterIndex, getPitchStepPath, pitchTrackComplete } from '@/lib/pitchChapters';

type Step = { id: string; step_key: string };
const allKeys = PITCH_CHAPTERS.flatMap((chapter) => chapter.keys);
const steps: Step[] = [...allKeys, 'extra-step'].map((key) => ({ id: key, step_key: key }));
type Checks = Map<number, { score: number }>;

describe('pitch chapters', () => {
  test('seven chapters in the walk-through order hold every active step and unlisted steps end chapter 7', () => {
    const chapters = buildPitchChapters(steps);
    expect(chapters.map((c) => c.title)).toEqual(['Intro', 'The Roadmap', 'DIY / Fresh Path', 'Switchover Path', 'Price Sheet and Close', 'Backyard', 'Objections & New Closes']);
    expect(chapters.map((c) => c.number)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(chapters[0].steps.map((s) => s.step_key)).toEqual(['intro']);
    expect(chapters[1].steps).toEqual([]);
    expect(chapters[1].isRoadmap).toBe(true);
    expect(chapters[1].requiresVideoCheck).toBe(false);
    expect(chapters.filter((c) => c.requiresVideoCheck).map((c) => c.number)).toEqual([1, 3, 4, 5, 6, 7]);
    expect(chapters[2].steps.map((s) => s.step_key)).toEqual(['fresh-thesis', 'fresh-discovery', 'fresh-service']);
    expect(chapters[3].steps.map((s) => s.step_key)).toEqual(['switch-thesis', 'switch-discovery', 'switch-differences']);
    expect(chapters[4].steps.map((s) => s.step_key)).toEqual(['fresh-pricing', 'fresh-price-sheet', 'switch-pricing', 'switch-price-sheet', 'close']);
    expect(chapters[5].steps.map((s) => s.step_key)).toEqual(['yes-address-close', 'acknowledge', 'move', 'backyard-rapport', 'hot-buttons', 'build-value', 'urgency', 'price-drop', 'reclose']);
    expect(chapters[6].steps.map((s) => s.step_key)).toEqual(['objections', 'new-closes', 'extra-step']);
    expect(allKeys).not.toContain('racking');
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
    expect(chapterComplete(chapters[2], new Map([[1, { score: 90 }]]))).toBe(false);
  });

  test('The Roadmap is unlocked from day one and is never the current chapter', () => {
    const chapters = buildPitchChapters(steps);
    expect(chapterLocked(chapters, 1, new Map())).toBe(false);
    expect(chapterLocked(chapters, 1, new Map([[1, { score: 10 }]]))).toBe(false);
    expect(currentChapterIndex(chapters, new Map())).toBe(0);
    expect(currentChapterIndex(chapters, new Map([[1, { score: 75 }]]))).toBe(2);
  });

  test('passing chapter 1 unlocks chapter 3 directly, with no chapter 2 video check', () => {
    const chapters = buildPitchChapters(steps);
    const checks: Checks = new Map();
    expect(chapterLocked(chapters, 0, checks)).toBe(false);
    expect(chapterLocked(chapters, 2, checks)).toBe(true);
    expect(chapterLockedLine(chapters, 2, checks)).toBe('Complete Intro to unlock');

    // Latest check under 75: still locked, and the line names the Chapter 1 video check.
    checks.set(1, { score: 74 });
    expect(chapterLocked(chapters, 2, checks)).toBe(true);
    expect(chapterLockedLine(chapters, 2, checks)).toBe('Pass the Chapter 1 video check to unlock');
    expect(currentChapterIndex(chapters, checks)).toBe(0);

    // Latest check at 75: chapter 3 opens, chapter 4 stays locked.
    checks.set(1, { score: 75 });
    expect(chapterLocked(chapters, 2, checks)).toBe(false);
    expect(chapterLocked(chapters, 3, checks)).toBe(true);
    expect(chapterLockedLine(chapters, 3, checks)).toBe('Complete DIY / Fresh Path to unlock');
    expect(currentChapterIndex(chapters, checks)).toBe(2);

    // A later chapter's check does not skip an unfinished one before it.
    expect(chapterLocked(chapters, 4, new Map([[1, { score: 80 }], [4, { score: 95 }]]))).toBe(true);
    // A stray chapter 2 row cannot open anything.
    expect(chapterLocked(chapters, 2, new Map([[2, { score: 100 }]]))).toBe(true);
  });

  test('a failed latest attempt locks the next chapter again', () => {
    const chapters = buildPitchChapters(steps);
    expect(chapterLocked(chapters, 2, new Map([[1, { score: 60 }]]))).toBe(true);
  });

  test('Learn Your Pitch is complete when chapter 7 has a latest video check of 75 or more', () => {
    const chapters = buildPitchChapters(steps);
    const beforeLast: Checks = new Map([1, 3, 4, 5, 6].map((number) => [number, { score: 100 }] as [number, { score: number }]));
    expect(chapterLocked(chapters, 6, beforeLast)).toBe(false);
    expect(pitchTrackComplete(beforeLast)).toBe(false);
    expect(pitchTrackComplete(new Map([...beforeLast, [7, { score: 74 }]]))).toBe(false);
    const all: Checks = new Map([...beforeLast, [7, { score: 75 }]]);
    expect(pitchTrackComplete(all)).toBe(true);
    expect(currentChapterIndex(chapters, all)).toBe(6);
  });

  test('each part maps to the DIY / Fresh path, the Switchover path, or neither', () => {
    for (const key of ['fresh-thesis', 'fresh-discovery', 'fresh-service', 'fresh-pricing', 'fresh-price-sheet']) expect(getPitchStepPath(key)).toBe('fresh');
    for (const key of ['switch-thesis', 'switch-discovery', 'switch-differences', 'switch-pricing', 'switch-price-sheet']) expect(getPitchStepPath(key)).toBe('switchover');
    for (const key of ['intro', 'close', 'yes-address-close', 'reclose', 'objections', 'new-closes']) expect(getPitchStepPath(key)).toBeNull();
  });
});
