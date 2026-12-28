import { supabase } from '@/integrations/supabase/client';
import { forgetShared, sharedRequest } from '@/lib/sharedRequest';

/**
 * Owner rule, Dec 28 2026: someone who has not signed paperwork is shown nowhere on the
 * regular screens, to anyone. Only the owner is exempt from signing. The database already
 * refuses unsigned profiles to managers and leads; these helpers hide them on the lists
 * that are built from shared directory, leaderboard, chat and search reads.
 */
export function isSignedOrOwner(
  p: { contract_signed_at?: string | null; role?: string | null } | null | undefined,
  ownerIds?: Set<string>,
  userId?: string,
): boolean {
  return Boolean(p?.contract_signed_at) || p?.role === 'owner' || Boolean(userId && ownerIds?.has(userId));
}

const KEY = 'visible-member-ids';

/** Ids of everyone who signed, plus the owner. One read shared by every list for a minute. */
export function loadVisibleMemberIds(): Promise<Set<string>> {
  return sharedRequest(
    KEY,
    async () => {
      const { data, error } = await (supabase as any).rpc('visible_member_ids');
      if (error) throw error;
      return new Set<string>(((data as unknown[] | null) ?? []).map((row) => String(row)));
    },
    60_000,
  );
}

/** Read again, for example straight after someone signs. */
export function resetVisibleMembers() {
  forgetShared(KEY);
}

/**
 * Drops people who have not signed from a list. If the lookup itself fails the list is
 * returned as it came, so a network blip never empties every roster in the app.
 */
export async function keepVisibleMembers<T>(
  rows: T[] | null | undefined,
  idOf: (row: T) => string | null | undefined = (row) => (row as { user_id?: string | null }).user_id,
): Promise<T[]> {
  const list = rows ?? [];
  if (list.length === 0) return list;
  try {
    const visible = await loadVisibleMemberIds();
    return list.filter((row) => {
      const id = idOf(row);
      return Boolean(id) && visible.has(String(id));
    });
  } catch {
    return list;
  }
}
