import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import type { Database } from '@/integrations/supabase/types';

export type PitchChapterCheck = Pick<
  Database['public']['Tables']['pitch_chapter_checks']['Row'],
  'chapter' | 'score' | 'passed' | 'feedback' | 'created_at'
>;

/** The signed-in person's chapter video checks, newest first, with the latest one per chapter. */
export function usePitchChapterChecks() {
  const { user } = useAuth();
  const [rows, setRows] = useState<PitchChapterCheck[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const refresh = useCallback(async () => {
    if (!user?.id) {
      setRows([]);
      setIsLoading(false);
      return;
    }
    const { data, error } = await supabase
      .from('pitch_chapter_checks')
      .select('chapter, score, passed, feedback, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });
    setLoadError(Boolean(error));
    // Keep the last good rows on a failed read so a passed chapter does not relock on a blip.
    if (!error) setRows(data ?? []);
    setIsLoading(false);
  }, [user?.id]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const latestByChapter = useMemo(() => {
    const latest = new Map<number, PitchChapterCheck>();
    for (const row of rows) {
      if (!latest.has(row.chapter)) latest.set(row.chapter, row);
    }
    return latest;
  }, [rows]);

  return { latestByChapter, isLoading, loadError, refresh };
}
