import { describe, expect, it } from 'bun:test';
import { stuckByUser, stuckSummary } from '@/lib/pitchStuck';

const row = (chapter: number, score: number, day: number, missed: string[] = []) => ({
  user_id: 'rep', chapter, score, passed: score >= 75, missed, created_at: `2026-12-${String(day).padStart(2, '0')}T10:00:00Z`,
});

describe('where a first-year rep is stuck', () => {
  it('a rep with no video checks is on Intro with no attempts and no score', () => {
    expect(stuckSummary([])).toEqual({ section: 'Intro', complete: false, attempts: 0, lastScore: null, missed: [] });
  });

  it('shows the first unpassed section, its attempts, the last score and what the last try missed', () => {
    const summary = stuckSummary([
      row(1, 80, 1),
      row(3, 55, 2, ['Discovery questions']),
      row(3, 62, 4, ['The exact thesis line', ' ']),
      row(3, 40, 3, ['Everything']),
    ]);
    expect(summary).toEqual({ section: 'DIY / Fresh', complete: false, attempts: 3, lastScore: 62, missed: ['The exact thesis line'] });
  });

  it('only the newest attempt on a section counts: a later fail puts the rep back on it', () => {
    expect(stuckSummary([row(1, 90, 1), row(1, 60, 2, ['The pivot question'])])).toMatchObject({ section: 'Intro', attempts: 2, lastScore: 60, missed: ['The pivot question'] });
    expect(stuckSummary([row(1, 74, 1)]).section).toBe('Intro');
    expect(stuckSummary([row(1, 75, 1)]).section).toBe('DIY / Fresh');
  });

  it('says Complete once all six sections passed', () => {
    const all = [1, 3, 4, 5, 6, 7].map((chapter, index) => row(chapter, 75, index + 1));
    expect(stuckSummary(all)).toEqual({ section: 'Complete', complete: true, attempts: 0, lastScore: null, missed: [] });
    // The old Roadmap chapter 2 is not a section.
    expect(stuckSummary([row(1, 80, 1), row(2, 10, 2)]).section).toBe('DIY / Fresh');
  });

  it('keeps each rep to their own checks, and lists a rep with none', () => {
    const result = stuckByUser([{ ...row(1, 80, 1), user_id: 'a' }, { ...row(1, 30, 1, ['Greeting']), user_id: 'b' }], ['a', 'b', 'c']);
    expect(result.get('a')?.section).toBe('DIY / Fresh');
    expect(result.get('b')).toMatchObject({ section: 'Intro', attempts: 1, lastScore: 30, missed: ['Greeting'] });
    expect(result.get('c')?.attempts).toBe(0);
  });
});
