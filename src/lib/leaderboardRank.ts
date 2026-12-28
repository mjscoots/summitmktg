import { supabase } from '@/integrations/supabase/client';
import { keepVisibleMembers } from '@/lib/contractVisibility';
import { sharedRequest } from '@/lib/sharedRequest';

/** This week's standings for the rank chip on Home; the home headers share one read for half a minute. */
export function loadCurrentLeaderboard(): Promise<any[] | null> {
  return sharedRequest(
    'current-leaderboard',
    async () => {
      const { data, error } = await (supabase.rpc as any)('get_current_leaderboard');
      if (error) throw error;
      return data ? await keepVisibleMembers(data as any[]) : null;
    },
    30_000,
  );
}
