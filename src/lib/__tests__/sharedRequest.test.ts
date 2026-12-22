import { afterEach, describe, expect, it, mock, spyOn } from 'bun:test';
import { forgetShared, sharedRequest } from '@/lib/sharedRequest';

afterEach(() => {
  forgetShared();
});

describe('sharedRequest', () => {
  it('sends one request for callers that ask at the same time', async () => {
    const load = mock(async () => 7);
    const [a, b, c] = await Promise.all([
      sharedRequest('k', load),
      sharedRequest('k', load),
      sharedRequest('k', load),
    ]);
    expect([a, b, c]).toEqual([7, 7, 7]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('reads again once the first read has finished when nothing is held', async () => {
    const load = mock(async () => 1);
    await sharedRequest('k', load);
    await sharedRequest('k', load);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('reuses the answer only for the hold time', async () => {
    let now = 1_000_000;
    const clock = spyOn(Date, 'now').mockImplementation(() => now);
    try {
      const load = mock(async () => 1);
      await sharedRequest('k', load, 1000);
      await sharedRequest('k', load, 1000);
      expect(load).toHaveBeenCalledTimes(1);
      now += 1001;
      await sharedRequest('k', load, 1000);
      expect(load).toHaveBeenCalledTimes(2);
    } finally {
      clock.mockRestore();
    }
  });

  it('never keeps a failed read', async () => {
    let calls = 0;
    const load = async () => {
      calls += 1;
      if (calls === 1) throw new Error('down');
      return 5;
    };
    await expect(sharedRequest('k', load, 60_000)).rejects.toThrow('down');
    await expect(sharedRequest('k', load, 60_000)).resolves.toBe(5);
  });

  it('keeps different keys apart and forgets by prefix', async () => {
    const load = mock(async () => 1);
    await sharedRequest('prefs:a', load, 60_000);
    await sharedRequest('prefs:b', load, 60_000);
    expect(load).toHaveBeenCalledTimes(2);
    forgetShared('prefs:a');
    await sharedRequest('prefs:a', load, 60_000);
    await sharedRequest('prefs:b', load, 60_000);
    expect(load).toHaveBeenCalledTimes(3);
  });
});
