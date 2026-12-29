import { useCallback, useMemo } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { usePitchChapterChecks } from '@/hooks/usePitchChapterChecks';
import { useUserResource } from '@/hooks/useUserResource';
import { isFirstYearRep } from '@/lib/trainingAccess';
import { pitchProgressResource, pitchStepsResource, type PitchStep, type PitchStepProgress } from '@/lib/pitchData';
import { buildPitchChapters, chapterReadable, currentChapterIndex, pitchTrackComplete, type LatestChapterChecks } from '@/lib/pitchChapters';

export type { PitchStep, PitchStepProgress };

const NO_STEPS: PitchStep[] = [];
const NO_PROGRESS: PitchStepProgress[] = [];

export const stepRequiresPass = (step: PitchStep) => step.is_gated && Boolean(step.script_md?.trim());

/**
 * A part is open when its section can be read: passed, being worked on, or one section ahead.
 * There is no part-to-part lock.
 * `open` is true for everyone who is not a first-year rep: nothing is locked for them.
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
  return index >= 0 && chapterReadable(chapters, index, latestChecks);
}

export function usePitchTrack() {
  const { user, role, profile } = useAuth();
  // Only first-year reps have to pass. Everyone else has all of training open.
  const firstYear = isFirstYearRep(role, profile?.experience);
  const bypass = !firstYear;
  // All three reads start together and are shared with Learn, the map and every lesson.
  const stepsRead = useUserResource(pitchStepsResource, user?.id);
  const progressRead = useUserResource(pitchProgressResource, user?.id);
  const { latestByChapter, isLoading: checksLoading, loadError: checksError, refresh: refreshChecks } = usePitchChapterChecks();
  const steps = stepsRead.data ?? NO_STEPS;
  const progressRows = progressRead.data ?? NO_PROGRESS;
  const { refresh: refreshSteps } = stepsRead;
  const { refresh: refreshProgress } = progressRead;

  const refresh = useCallback(async () => {
    await Promise.all([refreshSteps(), refreshProgress()]);
  }, [refreshSteps, refreshProgress]);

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
    /** Not a first-year rep: every section, lesson, the Sales Manual and Videos are open without passing. */
    bypass,
    firstYear,
    isLoading: stepsRead.isLoading || progressRead.isLoading || checksLoading,
    /** The lesson list is still on its way. The map itself does not need it to draw. */
    stepsLoading: stepsRead.isLoading,
    /** The video checks are still on their way: no section's real lock state is known yet. */
    checksLoading,
    loadError: stepsRead.error || progressRead.error || checksError,
    hasStarted,
    nextStep,
    refresh,
    refreshChecks,
  };
}
