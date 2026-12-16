import { describe, expect, test } from 'vitest';
import { PITCH_CHAPTERS, buildPitchChapters, chapterComplete, chapterLocked, currentChapterIndex } from '@/lib/pitchChapters';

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

  test('the next chapter stays locked until the one before it is complete', () => {
    const chapters = buildPitchChapters(steps);
    const passed = new Set(['intro', 'fresh-thesis']);
    const isPassed = (step: Step) => passed.has(step.id);
    expect(chapterLocked(chapters, 0, gated, isPassed)).toBe(false);
    expect(chapterLocked(chapters, 1, gated, isPassed)).toBe(true);
    expect(currentChapterIndex(chapters, gated, isPassed)).toBe(0);
    passed.add('fresh-discovery');
    expect(chapterLocked(chapters, 1, gated, isPassed)).toBe(false);
    expect(chapterLocked(chapters, 2, gated, isPassed)).toBe(true);
    expect(currentChapterIndex(chapters, gated, isPassed)).toBe(1);
  });
});
