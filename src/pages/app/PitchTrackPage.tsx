import { Link } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageBackButton } from '@/components/shared/PageBackButton';
import { usePitchTrack } from '@/hooks/usePitchTrack';
import { PitchRoadmap } from '@/components/training/PitchRoadmap';
import { Button } from '@/components/ui/button';
import { PITCH_CHAPTERS, chapterComplete, currentChapterIndex } from '@/lib/pitchChapters';

/** Learn Your Pitch: the pitch map is the page. */
export default function PitchTrackPage() {
  const { steps, chapters, latestByChapter, bypass, stepsLoading, checksLoading, loadError, refreshChecks } = usePitchTrack();
  // The map draws at once. For a first-year rep, passed, current and locked fill in when the
  // video checks arrive; until then every section is dimmed and closed, never shown as open.
  // For everyone else every lesson is open from the start: nothing is locked for them.
  const pending = Boolean(checksLoading);
  const passedCount = PITCH_CHAPTERS.filter((chapter) => chapterComplete(chapter, latestByChapter)).length;
  const allPassed = passedCount === PITCH_CHAPTERS.length;
  const currentStep = chapters[currentChapterIndex(chapters, latestByChapter)]?.steps[0];
  const continueTo = allPassed ? '/app/training/summer-sales-manual' : currentStep ? `/app/training/pitch/${currentStep.step_key}` : null;

  return (
    <AppLayout>
      <div className="min-h-full bg-[#0D0A08] mx-auto max-w-3xl px-3 py-6 sm:px-4">
        <PageBackButton to="/app/training" label="Learn" />
        <PageHeader
          title="Learn Your Pitch"
          context={bypass ? 'Every section is open. Video checks are optional practice.' : 'Pass each video check to unlock the next section.'}
          className="mb-6"
        />

        {loadError && <p role="alert" className="mb-4 text-sm text-destructive">Pitch training could not load completely. Refresh to try again.</p>}
        {!stepsLoading && steps.length === 0 ? (
          <div className="rounded-[var(--radius)] border border-dashed border-border p-8 text-center text-sm text-muted-foreground">Pitch steps are being prepared.</div>
        ) : (
          <>
            <div className="mb-4 flex min-h-[76px] min-w-0 flex-wrap items-center gap-4 rounded-2xl border border-white/[0.06] bg-gradient-to-b from-[#FF6A00]/[0.08] to-transparent p-4" aria-busy={pending || undefined}>
              <div className="min-w-0 flex-1">
                <p className={pending ? 'mb-2 text-sm font-semibold text-muted-foreground' : 'mb-2 text-sm font-semibold text-foreground'}>{pending ? 'Checking your progress' : `${passedCount} of 6 sections passed`}</p>
                <div role="progressbar" aria-label="Sections passed" aria-valuemin={0} aria-valuemax={6} aria-valuenow={pending ? undefined : passedCount} className="h-1 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-[#FF6A00]" style={{ width: pending ? 0 : `${passedCount / PITCH_CHAPTERS.length * 100}%` }} />
                </div>
              </div>
              {!pending && continueTo && <Button asChild className="min-h-11 bg-[#FF6A00] text-white hover:bg-[#FF6A00]/90"><Link to={continueTo}>Continue</Link></Button>}
            </div>
            <PitchRoadmap steps={steps} chapters={chapters} latestByChapter={latestByChapter} allOpen={bypass} pending={pending} onGraded={refreshChecks} />
          </>
        )}
      </div>
    </AppLayout>
  );
}
