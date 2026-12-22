import { describe, expect, it } from 'bun:test';
import { RECRUIT_TEXT_LABELS, recruitText, type RecruitTextStep } from '@/lib/recruitTexts';

const steps: RecruitTextStep[] = ['before1', 'after1', 'after2', 'call3Fresh', 'call3Other'];

describe('recruit texts', () => {
  it('labels each copy button by its message and call stage', () => {
    expect(RECRUIT_TEXT_LABELS).toEqual({
      before1: 'Copy intro text (before call 1)',
      after1: 'Copy after call 1 text',
      after2: 'Copy parents text',
      call3Fresh: 'Copy call 3 text (fresh rookie)',
      call3Other: 'Copy call 3 text (everyone else)',
    });
  });

  it('never includes bracket placeholders in a recruit text', () => {
    for (const step of steps) {
      const text = recruitText(step, 'Alex', 'Jordan');
      expect(text).not.toContain('[');
      expect(text).not.toContain(']');
    }
  });
});
