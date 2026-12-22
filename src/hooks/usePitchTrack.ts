import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { usePitchChapterChecks } from '@/hooks/usePitchChapterChecks';
import { usePitchViewAll } from '@/hooks/usePitchViewAll';
import { isManagerOrAbove } from '@/lib/roles';
import { buildPitchChapters, chapterLocked, currentChapterIndex, pitchTrackComplete, type LatestChapterChecks } from '@/lib/pitchChapters';
import type { Database } from '@/integrations/supabase/types';

export type PitchStep = Database['public']['Tables']['pitch_steps']['Row'];

export interface PitchStepProgress {
  step_id: string;
  passed: boolean;
  best_score: number | null;
  attempts: number;
  last_feedback: string | null;
}

export const stepRequiresPass = (step: PitchStep) => step.is_gated && Boolean(step.script_md?.trim());

/**
 * A part is open when its chapter is unlocked: there is no part-to-part lock.
 * `open` is the leader bypass or the owner/admin "View all" switch.
 */
export function pitchStepUnlocked(
  step: PitchStep,
  steps: PitchStep[],
  latestChecks: LatestChapterChecks,
  open: boolean,
) {
  if (open) return true;
  const chapters = buildPitchChapters(steps);
  const index = chapters.findIndex((chapter) => chapter.steps.some((candidate) => candidate.id === step.id));
  return index >= 0 && !chapterLocked(chapters, index, latestChecks);
}

export function usePitchTrack() {
  const { user, role, profile } = useAuth();
  const [steps, setSteps] = useState<PitchStep[]>([]);
  const [progressRows, setProgressRows] = useState<PitchStepProgress[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const bypass = isManagerOrAbove(role) || profile?.experience === 'veteran';
  const { latestByChapter, isLoading: checksLoading, loadError: checksError, refresh: refreshChecks } = usePitchChapterChecks();
  const { canViewAll, viewAll, setViewAll } = usePitchViewAll();

  const refresh = useCallback(async () => {
    if (!user?.id) {
      setIsLoading(false);
      return;
    }
    setLoadError(false);
    const [stepsRes, progressRes] = await Promise.all([
      supabase
        .from('pitch_steps')
        .select('*')
        .eq('is_active', true)
        .eq('vertical', 'Pest')
        .order('display_order'),
      supabase.rpc('my_pitch_progress'),
    ]);

    if (stepsRes.error || progressRes.error) {
      setLoadError(true);
    }
    setSteps(stepsRes.data ?? []);
    setProgressRows((progressRes.data ?? []) as PitchStepProgress[]);
    setIsLoading(false);
  }, [user?.id]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const progress = useMemo(
    () => new Map(progressRows.map((row) => [row.step_id, row])),
    [progressRows],
  );
  const chapters = useMemo(() => buildPitchChapters(steps), [steps]);
  // Learn Your Pitch is complete when the last chapter's latest video check passed.
  const complete = pitchTrackComplete(latestByChapter);
  const hasStarted = latestByChapter.size > 0 || progressRows.some((row) => row.attempts > 0);
  const currentChapter = chapters[currentChapterIndex(chapters, latestByChapter)];
  // The part to read next: the first part of the current chapter until its video check has a try.
  const nextStep = !complete && currentChapter && !latestByChapter.has(currentChapter.number)
    ? currentChapter.steps[0] ?? null
    : null;

  return {
    steps,
    progress,
    chapters,
    latestByChapter,
    complete,
    bypass,
    canViewAll,
    viewAll,
    setViewAll,
    isLoading: isLoading || checksLoading,
    loadError: loadError || checksError,
    hasStarted,
    nextStep,
    refresh,
    refreshChecks,
  };
}
