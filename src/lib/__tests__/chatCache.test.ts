import { beforeEach, describe, expect, it, mock } from 'bun:test';

const rpc = mock();
mock.module('@/integrations/supabase/client', () => ({ supabase: { rpc: (...args: unknown[]) => rpc(...args) } }));

const { cachedRoomCount, clearRoomCache, prefetchRoomCache, readRoomCache, writeRoomCache } = await import('@/lib/chatCache');

const page = {
  has_more: true,
  messages: [
    { id: 'm1', user_id: 'u1', content: 'Morning', created_at: '2026-12-24T10:00:00Z', sender_name: 'Sal', channel: 'general' },
  ],
};

describe('chat room cache', () => {
  beforeEach(() => {
    clearRoomCache();
    rpc.mockReset();
    rpc.mockResolvedValue({ data: page, error: null });
  });

  it('prefetches a room once and reuses it for a minute', async () => {
    await prefetchRoomCache('general');
    await prefetchRoomCache('general');
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('get_channel_messages', { _channel: 'general', _limit: 50 });
    const room = readRoomCache<{ id: string }>('general');
    expect(room?.messages.map((m) => m.id)).toEqual(['m1']);
    expect(room?.hasMore).toBe(true);
    expect((room?.profiles as Record<string, { full_name: string }>).u1.full_name).toBe('Sal');
  });

  it('does not start a second request while one is in flight', async () => {
    const first = prefetchRoomCache('general');
    const second = prefetchRoomCache('general');
    await Promise.all([first, second]);
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it('fetches again once the cached copy is older than a minute', async () => {
    writeRoomCache('general', { messages: [], hasMore: false, profiles: {}, fetchedAt: Date.now() - 61_000 });
    await prefetchRoomCache('general');
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it('never replaces what the open room wrote while the request was in flight', async () => {
    let release: (v: unknown) => void = () => {};
    rpc.mockReturnValue(new Promise((resolve) => { release = resolve; }));
    const pending = prefetchRoomCache('general');
    writeRoomCache('general', { messages: [{ id: 'live' }], hasMore: false, profiles: {}, fetchedAt: Date.now() + 5 });
    release({ data: page, error: null });
    await pending;
    expect(readRoomCache<{ id: string }>('general')?.messages.map((m) => m.id)).toEqual(['live']);
  });

  it('leaves the cache alone when the read fails', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'nope' } });
    await prefetchRoomCache('general');
    expect(readRoomCache('general')).toBeNull();
  });

  it('holds fifteen rooms at most', () => {
    for (let i = 0; i < 20; i += 1) writeRoomCache(`room-${i}`, { messages: [], hasMore: false, profiles: {} });
    expect(cachedRoomCount()).toBe(15);
    expect(readRoomCache('room-4')).toBeNull();
    expect(readRoomCache('room-5')).not.toBeNull();
  });
});
