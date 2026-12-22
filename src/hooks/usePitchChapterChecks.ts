import { useMemo } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useUserResource } from '@/hooks/useUserResource';
import { pitchChecksResource, type PitchChapterCheck } from '@/lib/pitchData';

export type { PitchChapterCheck };

const NO_ROWS: PitchChapterCheck[] = [];

/** The signed-in person's chapter video checks, newest first, with the latest one per chapter. */
export function usePitchChapterChecks() {
  const { user } = useAuth();
  // A failed read keeps the last good rows, so a passed chapter does not relock on a blip.
  const { data, isLoading, error, refresh } = useUserResource(pitchChecksResource, user?.id);
  const rows = data ?? NO_ROWS;

  const latestByChapter = useMemo(() => {
    const latest = new Map<number, PitchChapterCheck>();
    for (const row of rows) {
      if (!latest.has(row.chapter)) latest.set(row.chapter, row);
    }
    return latest;
  }, [rows]);

  return { latestByChapter, isLoading, loadError: error, refresh };
}
