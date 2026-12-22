import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { TablesUpdate } from '@/integrations/supabase/types';
import { useAuth } from '@/hooks/useAuth';
import { useUserResource } from '@/hooks/useUserResource';
import { DEFAULT_BOOTCAMP_DEADLINE, bootcampResource, createBootcampRow, type BootcampDeadlineInfo, type BootcampProgress } from '@/lib/entryChecks';

export type { BootcampDeadlineInfo, BootcampProgress };

export function useBootcamp() {
  const { user, role, isLoading: authLoading } = useAuth();
  const [skipped, setSkipped] = useState(false);
  const roleBypass = role === 'manager' || role === 'admin' || role === 'owner';
  // Shared with the entry gate and started at sign-in, so pages do not wait on it again.
  // A manager, admin or owner never reads it.
  const read = useUserResource(bootcampResource, user && !roleBypass ? user.id : null);
  const check = read.error ? undefined : read.data;
  const isBypassed = roleBypass || Boolean(check?.bypassByRole);
  const progress = check?.progress ?? null;
  const hasLoadError = read.error;
  const globalRequired = check?.globalRequired ?? true;
  const skipAllowed = check?.skipAllowed ?? false;
  const deadlineInfo = check?.deadlineInfo ?? DEFAULT_BOOTCAMP_DEADLINE;
  const fetchProgress = read.refresh;
  // A rep with no checklist row yet gets one here, as before, and keeps waiting until it exists.
  const needsRow = Boolean(user && !authLoading && !roleBypass && check && !check.bypassByRole && !check.progress);
  const userId = user?.id;
  useEffect(() => {
    if (needsRow && userId) void createBootcampRow(userId);
  }, [needsRow, userId]);
  // CRITICAL: no decision is made until auth has fully loaded the role.
  const isLoading = authLoading || read.isLoading || needsRow;

  const updatePhase = async (phase: 1 | 2 | 3, data: Record<string, unknown>) => {
    if (!user || !progress) return false;

    const phaseKey = `phase_${phase}_complete`;
    const updateData: TablesUpdate<'bootcamp_progress'> = { ...data, [phaseKey]: true };

    const willComplete =
      (phase === 1 || progress.phase_1_complete) &&
      (phase === 2 || progress.phase_2_complete) &&
      (phase === 3 || progress.phase_3_complete);

    if (willComplete) {
      updateData.bootcamp_completed = true;
      updateData.bootcamp_completed_at = new Date().toISOString();
    }

    const { error } = await supabase
      .from('bootcamp_progress')
      .update(updateData)
      .eq('user_id', user.id);

    if (error) {
      console.error('Error updating bootcamp phase:', error);
      return false;
    }

    // Post bot shoutout when bootcamp is completed
    if (willComplete) {
      try {
        const { data: prof } = await supabase
          .from('profiles')
          .select('full_name')
          .eq('user_id', user.id)
          .single();
        if (prof?.full_name) {
          const { postBotShoutout } = await import('@/lib/botShoutout');
          postBotShoutout(user.id, prof.full_name, 'bootcamp');
        }
      } catch { /* non-critical */ }
    }

    await fetchProgress();
    return true;
  };

  const isExempt = progress?.bootcamp_exempt === true;
  const isLocked = !!user && !isBypassed && !hasLoadError && globalRequired && !isExempt && !skipped && !isLoading && (!progress || !progress.bootcamp_completed);

  const currentPhase = !progress
    ? 0
    : !progress.phase_1_complete
    ? 1
    : !progress.phase_2_complete
    ? 2
    : !progress.phase_3_complete
    ? 3
    : 0;

  const skipBootcamp = () => setSkipped(true);

  return {
    progress,
    isLoading,
    isLocked,
    isBypassed,
    currentPhase,
    updatePhase,
    refetch: fetchProgress,
    deadlineInfo,
    skipAllowed,
    skipBootcamp,
  };
}
