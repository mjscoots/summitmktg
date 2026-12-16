import { describe, expect, test } from 'vitest';
import { CHAPTER_PASS_SCORE, PITCH_CHAPTERS, buildPitchChapters, chapterComplete, chapterLocked, chapterLockedLine, currentChapterIndex } from '@/lib/pitchChapters';

type Step = { id: string; step_key: string; gated: boolean };
const allKeys = PITCH_CHAPTERS.flatMap((chapter) => chapter.keys);
const steps: Step[] = [...allKeys, 'extra-step'].map((key) => ({ id: key, step_key: key, gated: key !== 'fresh-price-sheet' }));
const gated = (step: Step) => step.gated;

describe('pitch chapters', () => {
  test('seven chapters hold every active step and unlisted steps end chapter 7', () => {
    const chapters = buildPitchChapters(steps);
    expect(chapters).toHaveLength(7);
    expect(chapters[0].steps.map((s) => s.step_key)).toEqual(['intro', 'fresh-thesis', 'fresh-discovery']);
    expect(chapters[3].steps.map((s) => s.step_key)).toEqual(['switch-pricing', 'switch-price-sheet', 'close', 'yes-address-close']);
    expect(chapters[6].steps.at(-1)?.step_key).toBe('extra-step');
    expect(chapters.flatMap((c) => c.steps)).toHaveLength(steps.length);
  });

  test('a chapter is complete only when every graded part is passed', () => {
    const chapters = buildPitchChapters(steps);
    const passed = new Set(['fresh-service', 'fresh-pricing']);
    const isPassed = (step: Step) => passed.has(step.id);
    expect(chapterComplete(chapters[1], gated, isPassed)).toBe(true);
    expect(chapterComplete(chapters[0], gated, isPassed)).toBe(false);
  });

  test('the pass mark for the chapter video check is 75', () => {
    expect(CHAPTER_PASS_SCORE).toBe(75);
  });

  test('the next chapter needs every part passed and a latest video check of 75 or more', () => {
    const chapters = buildPitchChapters(steps);
    const passed = new Set(['intro', 'fresh-thesis']);
    const isPassed = (step: Step) => passed.has(step.id);
    const checks = new Map<number, { score: number }>();
    expect(chapterLocked(chapters, 0, gated, isPassed, checks)).toBe(false);
    expect(chapterLocked(chapters, 1, gated, isPassed, checks)).toBe(true);
    expect(chapterLockedLine(chapters, 1, gated, isPassed)).toBe('Complete Intro and Fresh / DIY to unlock');
    expect(currentChapterIndex(chapters, gated, isPassed, checks)).toBe(0);

    // Parts passed, no video check yet: still locked.
    passed.add('fresh-discovery');
    expect(chapterLocked(chapters, 1, gated, isPassed, checks)).toBe(true);
    expect(chapterLockedLine(chapters, 1, gated, isPassed)).toBe('Pass the Chapter 1 video check to unlock');
    expect(currentChapterIndex(chapters, gated, isPassed, checks)).toBe(0);

    // Latest check under 75: still locked.
    checks.set(1, { score: 74 });
    expect(chapterLocked(chapters, 1, gated, isPassed, checks)).toBe(true);
    expect(currentChapterIndex(chapters, gated, isPassed, checks)).toBe(0);

    // Latest check at 75: chapter 2 opens, chapter 3 stays locked.
    checks.set(1, { score: 75 });
    expect(chapterLocked(chapters, 1, gated, isPassed, checks)).toBe(false);
    expect(chapterLocked(chapters, 2, gated, isPassed, checks)).toBe(true);
    expect(currentChapterIndex(chapters, gated, isPassed, checks)).toBe(1);
  });

  test('a failed latest attempt locks the next chapter again and a video check alone is not enough', () => {
    const chapters = buildPitchChapters(steps);
    const all = (_step: Step) => true;
    const none = (_step: Step) => false;
    expect(chapterLocked(chapters, 1, gated, all, new Map([[1, { score: 60 }]]))).toBe(true);
    expect(chapterLocked(chapters, 1, gated, none, new Map([[1, { score: 90 }]]))).toBe(true);
    const everyCheck = new Map(chapters.map((chapter) => [chapter.number, { score: 80 }] as [number, { score: number }]));
    expect(currentChapterIndex(chapters, gated, all, everyCheck)).toBe(6);
  });
});
