import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { isManagerOrAbove } from '@/lib/roles';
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

export function pitchStepUnlocked(
  step: PitchStep,
  steps: PitchStep[],
  progress: Map<string, PitchStepProgress>,
  bypass: boolean,
) {
  if (bypass) return true;
  const index = steps.findIndex((candidate) => candidate.id === step.id);
  return steps.slice(0, Math.max(0, index)).every((candidate) =>
    !stepRequiresPass(candidate) || progress.get(candidate.id)?.passed === true,
  );
}

export function usePitchTrack() {
  const { user, role } = useAuth();
  const [steps, setSteps] = useState<PitchStep[]>([]);
  const [progressRows, setProgressRows] = useState<PitchStepProgress[]>([]);
  const [complete, setComplete] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const bypass = isManagerOrAbove(role);

  const refresh = useCallback(async () => {
    if (!user?.id) {
      setIsLoading(false);
      return;
    }
    setLoadError(false);
    const [stepsRes, progressRes, completeRes] = await Promise.all([
      supabase
        .from('pitch_steps')
        .select('*')
        .eq('is_active', true)
        .eq('vertical', 'Pest')
        .order('display_order'),
      supabase.rpc('my_pitch_progress'),
      supabase.rpc('pitch_track_complete', { _user_id: user.id }),
    ]);

    if (stepsRes.error || progressRes.error || completeRes.error) {
      setLoadError(true);
    }
    setSteps(stepsRes.data ?? []);
    setProgressRows((progressRes.data ?? []) as PitchStepProgress[]);
    setComplete(completeRes.data === true);
    setIsLoading(false);
  }, [user?.id]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const progress = useMemo(
    () => new Map(progressRows.map((row) => [row.step_id, row])),
    [progressRows],
  );
  const gradedSteps = useMemo(() => steps.filter(stepRequiresPass), [steps]);
  const passedCount = gradedSteps.filter((step) => progress.get(step.id)?.passed).length;
  const hasStarted = progressRows.some((row) => row.attempts > 0);
  const nextStep = gradedSteps.find((step) => !progress.get(step.id)?.passed) ?? null;

  return {
    steps,
    progress,
    complete: complete && gradedSteps.every((step) => progress.get(step.id)?.passed),
    bypass,
    isLoading,
    loadError,
    passedCount,
    totalSteps: gradedSteps.length,
    hasStarted,
    nextStep,
    refresh,
  };
}
