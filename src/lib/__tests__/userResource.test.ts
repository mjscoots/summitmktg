import { describe, expect, it } from 'bun:test';
import { createUserResource } from '@/lib/userResource';

describe('shared per-person data', () => {
  it('reads once for screens that open together and reuses the copy while it is fresh', async () => {
    let reads = 0;
    const resource = createUserResource(async () => { reads += 1; return ['intro']; }, 60_000);
    resource.ensure('a'); resource.ensure('a');
    expect(resource.read('a')).toEqual({ data: undefined, loaded: false, error: false });
    await resource.refresh('a');
    expect(resource.read('a')).toEqual({ data: ['intro'], loaded: true, error: false });
    const before = reads;
    resource.ensure('a');
    expect(reads).toBe(before);
  });
  it('keeps the last good data when a later read fails, and tries again next time', async () => {
    let fail = false; let reads = 0;
    const resource = createUserResource(async () => { reads += 1; if (fail) throw new Error('offline'); return [75]; }, 60_000);
    await resource.refresh('a');
    fail = true;
    await resource.refresh('a');
    expect(resource.read('a')).toEqual({ data: [75], loaded: true, error: true });
    const before = reads;
    resource.ensure('a');
    expect(reads).toBe(before + 1);
  });
  it('never shows one person the data read for another', async () => {
    const resource = createUserResource(async (userId) => [userId], 60_000);
    await resource.refresh('a');
    expect(resource.read('b')).toEqual({ data: undefined, loaded: false, error: false });
    resource.ensure('b');
    expect(resource.read('a').loaded).toBe(false);
  });
  it('a re-read after grading wins over an older read still on its way', async () => {
    const answers: ((value: number[]) => void)[] = [];
    const resource = createUserResource(() => new Promise<number[]>((resolve) => { answers.push(resolve); }), 60_000);
    const older = resource.refresh('a');
    const newer = resource.refresh('a');
    answers[1]([80]); await newer;
    answers[0]([40]); await older;
    expect(resource.read('a').data).toEqual([80]);
  });
});
