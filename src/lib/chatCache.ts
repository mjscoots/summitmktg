/**
 * Pass 211 - the last opened rooms stay in memory so going back into a room
 * paints on the first frame instead of replaying a spinner. Memory only:
 * nothing is written to storage and nothing survives a reload.
 */
import { supabase } from '@/integrations/supabase/client';
import { withArchivedSuffix } from '@/lib/archived';
import { hideSignedCount } from '@/lib/chatRedact';

export interface CachedRoom<T> {
  messages: T[];
  hasMore: boolean;
  profiles: Record<string, unknown>;
  /** When this copy was last read from the server or written by the open room. */
  fetchedAt: number;
}

const MAX_ROOMS = 15;
/** A prefetched room this fresh is not fetched again. */
const PREFETCH_STALE_MS = 60_000;
const store = new Map<string, CachedRoom<any>>();
const inFlight = new Set<string>();

export function readRoomCache<T>(channel: string): CachedRoom<T> | null {
  const hit = store.get(channel);
  if (!hit) return null;
  // Touch it so the least recently opened room is the one evicted.
  store.delete(channel);
  store.set(channel, hit);
  return hit as CachedRoom<T>;
}

export function writeRoomCache<T>(
  channel: string,
  room: Omit<CachedRoom<T>, 'fetchedAt'> & { fetchedAt?: number }
) {
  if (store.has(channel)) store.delete(channel);
  store.set(channel, { ...room, fetchedAt: room.fetchedAt ?? Date.now() });
  while (store.size > MAX_ROOMS) {
    const oldest = store.keys().next().value as string | undefined;
    if (oldest === undefined) break;
    store.delete(oldest);
  }
}

/** Test hook: how many rooms are held right now. */
export function cachedRoomCount() {
  return store.size;
}

export interface RoomProfile {
  full_name: string;
  avatar_url: string | null;
  is_active_now?: boolean;
  role?: string;
}

export interface RoomMessage {
  id: string;
  user_id: string;
  content: string;
  is_ai: boolean;
  created_at: string;
  reply_to: string | null;
  channel: string;
  is_pinned: boolean;
  kind?: string;
  ref_id?: string | null;
  meta?: Record<string, unknown> | null;
  reply_sender?: string | null;
  reply_excerpt?: string | null;
  edited_at?: string | null;
}

export type RoomReactions = Record<string, Record<string, { count: number; mine: boolean }>>;

/** Rows from get_channel_messages -> messages, sender profiles and reaction tallies. No state, no requests. */
export function parseRoomRows(rows: any[]): {
  messages: RoomMessage[];
  profiles: Record<string, RoomProfile>;
  reactions: RoomReactions;
} {
  const profiles: Record<string, RoomProfile> = {};
  const reactions: RoomReactions = {};
  const messages: RoomMessage[] = (rows || []).map((r) => {
    if (!r.is_ai && r.user_id) {
      profiles[r.user_id] = {
        full_name: withArchivedSuffix(r.sender_name || '', r.sender_archived),
        avatar_url: r.sender_avatar ?? null,
        is_active_now: r.sender_active ?? false,
        role: r.sender_role ?? undefined,
      };
    }
    const list = (r.reactions || []) as { emoji: string; count: number; mine: boolean }[];
    if (list.length) {
      reactions[r.id] = Object.fromEntries(list.map((x) => [x.emoji, { count: x.count, mine: !!x.mine }]));
    }
    return {
      id: r.id,
      user_id: r.user_id,
      content: hideSignedCount(r.content),
      is_ai: !!r.is_ai,
      created_at: r.created_at,
      reply_to: r.reply_to ?? null,
      channel: r.channel || 'general',
      is_pinned: !!r.is_pinned,
      kind: r.kind || 'text',
      ref_id: r.ref_id ?? null,
      meta: r.meta ?? null,
      reply_sender: r.reply_sender ?? null,
      reply_excerpt: r.reply_excerpt ?? null,
      edited_at: r.edited_at ?? null,
    };
  });
  return { messages, profiles, reactions };
}

/**
 * Reads a room's first page ahead of time so opening it paints at once. A read
 * only: it skips a room cached in the last minute or already being fetched, and
 * never replaces a copy the open room wrote while the request was in flight.
 */
export async function prefetchRoomCache(channel: string): Promise<void> {
  if (!channel || inFlight.has(channel)) return;
  const hit = store.get(channel);
  if (hit && Date.now() - hit.fetchedAt < PREFETCH_STALE_MS) return;
  inFlight.add(channel);
  const startedAt = Date.now();
  try {
    const { data, error } = await (supabase as any).rpc('get_channel_messages', { _channel: channel, _limit: 50 });
    if (error || !data || data.error) return;
    const current = store.get(channel);
    if (current && current.fetchedAt >= startedAt) return;
    const { messages, profiles } = parseRoomRows(data.messages || []);
    writeRoomCache<RoomMessage>(channel, { messages, hasMore: !!data.has_more, profiles });
  } catch {
    // A failed prefetch costs nothing: the room loads the usual way when opened.
  } finally {
    inFlight.delete(channel);
  }
}

/** Test hook: empties the cache. */
export function clearRoomCache() {
  store.clear();
  inFlight.clear();
}
