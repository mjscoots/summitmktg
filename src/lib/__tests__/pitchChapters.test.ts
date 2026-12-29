import { describe, expect, test } from 'vitest';
import { CHAPTER_PASS_SCORE, PITCH_CHAPTERS, PITCH_FORK_ANSWERS, PITCH_FORK_QUESTION, buildPitchChapters, chapterComplete, chapterLocked, chapterLockedLine, chapterReadLockedLine, chapterReadable, chapterState, currentChapterIndex, readingAheadLine, firstSpokenLine, getPitchStepPath, pitchTrackComplete } from '@/lib/pitchChapters';

type Step = { id: string; step_key: string };
const allKeys = PITCH_CHAPTERS.flatMap((chapter) => chapter.keys);
const steps: Step[] = [...allKeys, 'extra-step'].map((key) => ({ id: key, step_key: key }));
type Checks = Map<number, { score: number }>;

describe('pitch chapters', () => {
  test('six graded sections keep their stored chapter numbers, hold every active step, and unlisted steps end section 7', () => {
    const chapters = buildPitchChapters(steps);
    expect(chapters.map((c) => c.title)).toEqual(['Intro', 'DIY / Fresh', 'Switchover', 'Price sheet and Close', 'Backyard', 'Objections and New closes']);
    // 2 was the old Roadmap chapter: it is gone from the list and the graded numbers did not move.
    expect(chapters.map((c) => c.number)).toEqual([1, 3, 4, 5, 6, 7]);
    expect(chapters.every((c) => c.requiresVideoCheck)).toBe(true);
    expect(chapters[0].steps.map((s) => s.step_key)).toEqual(['intro']);
    expect(chapters[1].steps.map((s) => s.step_key)).toEqual(['fresh-thesis', 'fresh-discovery', 'fresh-service']);
    expect(chapters[2].steps.map((s) => s.step_key)).toEqual(['switch-thesis', 'switch-discovery', 'switch-differences']);
    expect(chapters[3].steps.map((s) => s.step_key)).toEqual(['fresh-pricing', 'fresh-price-sheet', 'switch-pricing', 'switch-price-sheet', 'close']);
    expect(chapters[4].steps.map((s) => s.step_key)).toEqual(['yes-address-close', 'acknowledge', 'move', 'backyard-rapport', 'hot-buttons', 'build-value', 'urgency', 'price-drop', 'reclose']);
    expect(chapters[5].steps.map((s) => s.step_key)).toEqual(['objections', 'new-closes', 'extra-step']);
    expect(allKeys).not.toContain('racking');
    expect(chapters.map((c) => c.title).join(' ')).not.toMatch(/roadmap|no loop/i);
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

  test('sections unlock in map order: Intro, DIY / Fresh, Switchover, Price sheet and Close, Backyard, Objections and New closes', () => {
    const chapters = buildPitchChapters(steps);
    const checks: Checks = new Map();
    expect(chapterLocked(chapters, 0, checks)).toBe(false);
    expect(chapters.slice(1).map((_, i) => chapterLocked(chapters, i + 1, checks))).toEqual([true, true, true, true, true]);
    expect(chapterLockedLine(chapters, 1, checks)).toBe('Complete Intro to unlock');
    expect(currentChapterIndex(chapters, checks)).toBe(0);

    // Latest check under 75: still locked, and the line names the Intro video check.
    checks.set(1, { score: 74 });
    expect(chapterLocked(chapters, 1, checks)).toBe(true);
    expect(chapterLockedLine(chapters, 1, checks)).toBe('Pass the Intro video check to unlock');
    expect(currentChapterIndex(chapters, checks)).toBe(0);

    // Each stored number opens exactly the next section.
    const order = [1, 3, 4, 5, 6];
    order.forEach((number, position) => {
      checks.set(number, { score: 75 });
      expect(chapterLocked(chapters, position + 1, checks)).toBe(false);
      if (position + 2 < chapters.length) expect(chapterLocked(chapters, position + 2, checks)).toBe(true);
      expect(currentChapterIndex(chapters, checks)).toBe(position + 1);
    });
    expect(chapterLockedLine(chapters, 2, new Map([[1, { score: 75 }]]))).toBe('Complete DIY / Fresh to unlock');

    // A later section's check does not skip an unfinished one before it.
    expect(chapterLocked(chapters, 3, new Map([[1, { score: 80 }], [4, { score: 95 }]]))).toBe(true);
    // A stray chapter 2 row from the old Roadmap cannot open anything.
    expect(chapterLocked(chapters, 1, new Map([[2, { score: 100 }]]))).toBe(true);
  });

  test('a first-year rep has four states and reads exactly one section ahead, never two', () => {
    const chapters = buildPitchChapters(steps);
    const states = (checks: Checks) => chapters.map((_, index) => chapterState(chapters, index, checks));
    const readable = (checks: Checks) => chapters.map((_, index) => chapterReadable(chapters, index, checks));

    expect(states(new Map())).toEqual(['working', 'reading-ahead', 'locked', 'locked', 'locked', 'locked']);
    expect(readable(new Map())).toEqual([true, true, false, false, false, false]);

    // A failed Intro check changes nothing: still working on Intro, still one ahead.
    expect(states(new Map([[1, { score: 74 }]]))).toEqual(['working', 'reading-ahead', 'locked', 'locked', 'locked', 'locked']);

    // Each pass moves the window one section along.
    const checks: Checks = new Map();
    [1, 3, 4, 5].forEach((number, position) => {
      checks.set(number, { score: 75 });
      const expected = chapters.map((_, index) =>
        index <= position ? 'passed' : index === position + 1 ? 'working' : index === position + 2 ? 'reading-ahead' : 'locked');
      expect(states(checks)).toEqual(expected);
      expect(readable(checks)).toEqual(expected.map((state) => state !== 'locked'));
    });
    checks.set(6, { score: 75 });
    expect(states(checks)).toEqual(['passed', 'passed', 'passed', 'passed', 'passed', 'working']);
    checks.set(7, { score: 75 });
    expect(states(checks)).toEqual(['passed', 'passed', 'passed', 'passed', 'passed', 'passed']);

    // Reading ahead never opens the video check: that still needs the section before it passed.
    expect(chapterState(chapters, 1, new Map())).toBe('reading-ahead');
    expect(chapterLocked(chapters, 1, new Map())).toBe(true);
    expect(readingAheadLine(chapters, 1)).toBe('Read ahead now. Pass the Intro video check to record this one.');
    // A locked section names the section that has to pass before its lessons open.
    expect(chapterReadLockedLine(chapters, 2, new Map())).toBe('Complete Intro to unlock');
    expect(chapterReadLockedLine(chapters, 3, new Map([[1, { score: 75 }]]))).toBe('Complete DIY / Fresh to unlock');
    expect(chapterReadLockedLine(chapters, 3, new Map([[1, { score: 75 }], [3, { score: 60 }]]))).toBe('Pass the DIY / Fresh video check to unlock');
  });

  test('a failed latest attempt locks the next chapter again', () => {
    const chapters = buildPitchChapters(steps);
    expect(chapterLocked(chapters, 1, new Map([[1, { score: 60 }]]))).toBe(true);
  });

  test('Learn Your Pitch is complete when chapter 7 has a latest video check of 75 or more', () => {
    const chapters = buildPitchChapters(steps);
    const beforeLast: Checks = new Map([1, 3, 4, 5, 6].map((number) => [number, { score: 100 }] as [number, { score: number }]));
    expect(chapterLocked(chapters, 5, beforeLast)).toBe(false);
    expect(pitchTrackComplete(beforeLast)).toBe(false);
    expect(pitchTrackComplete(new Map([...beforeLast, [7, { score: 74 }]]))).toBe(false);
    const all: Checks = new Map([...beforeLast, [7, { score: 75 }]]);
    expect(pitchTrackComplete(all)).toBe(true);
    expect(currentChapterIndex(chapters, all)).toBe(5);
  });

  test('each part maps to the DIY / Fresh path, the Switchover path, or neither', () => {
    for (const key of ['fresh-thesis', 'fresh-discovery', 'fresh-service', 'fresh-pricing', 'fresh-price-sheet']) expect(getPitchStepPath(key)).toBe('fresh');
    for (const key of ['switch-thesis', 'switch-discovery', 'switch-differences', 'switch-pricing', 'switch-price-sheet']) expect(getPitchStepPath(key)).toBe('switchover');
    for (const key of ['intro', 'close', 'yes-address-close', 'reclose', 'objections', 'new-closes']) expect(getPitchStepPath(key)).toBeNull();
  });

  test('the fork lines come word for word from the thesis lessons, with the exact fallbacks', () => {
    expect(PITCH_FORK_QUESTION).toBe('Do you guys have someone, or not yet?');
    expect(firstSpokenLine('(If "not yet" or "I do it myself")\nPerfect, that\'s exactly why I\'m here.', 'x')).toBe("Perfect, that's exactly why I'm here.");
    expect(firstSpokenLine('(If "yeah, we have someone")\nI know for most the neighbors they were using Terminix or Orkin, who did you guys end up with? (Company)\nOh you\'ll love that I stopped by!', 'x'))
      .toBe('I know for most the neighbors they were using Terminix or Orkin, who did you guys end up with?');
    expect(firstSpokenLine('**Greeting**\n\n(Smile) Hey there.', 'x')).toBe('Hey there.');
    for (const empty of [null, undefined, '', '(Only a cue)']) {
      expect(firstSpokenLine(empty, PITCH_FORK_ANSWERS.fresh.fallback)).toBe("Perfect, that's exactly why I'm here.");
      expect(firstSpokenLine(empty, PITCH_FORK_ANSWERS.switchover.fallback)).toBe('I know for most the neighbors they were using Terminix or Orkin, who did you guys end up with?');
    }
  });
});
