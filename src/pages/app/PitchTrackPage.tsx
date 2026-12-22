import { Link } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageBackButton } from '@/components/shared/PageBackButton';
import { usePitchTrack } from '@/hooks/usePitchTrack';
import { Switch } from '@/components/ui/switch';
import { PitchRoadmap } from '@/components/training/PitchRoadmap';
import { Button } from '@/components/ui/button';
import { PITCH_CHAPTERS, chapterComplete, currentChapterIndex } from '@/lib/pitchChapters';

/** Learn Your Pitch: the pitch map is the page. */
export default function PitchTrackPage() {
  const { steps, chapters, latestByChapter, canViewAll, viewAll, setViewAll, stepsLoading, checksLoading, loadError, refreshChecks } = usePitchTrack();
  // The map draws at once. Passed, current and locked fill in when the video checks arrive;
  // until then every section is dimmed and closed, never shown as open.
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
          context="Pass each video check to unlock the next section."
          action={canViewAll ? (
            // Owner and managers only; the switch opens locked steps for viewing only.
            <div className="flex shrink-0 flex-col items-end gap-1">
              <label className="flex min-h-11 items-center gap-2 text-sm font-medium text-foreground">
                View all
                <Switch checked={viewAll} onCheckedChange={setViewAll} aria-label="View all" />
              </label>
              {viewAll && <p className="text-xs text-muted-foreground">View all is on. Every step is open to view only. Nothing is marked passed.</p>}
            </div>
          ) : undefined}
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
            <PitchRoadmap steps={steps} chapters={chapters} latestByChapter={latestByChapter} viewAll={viewAll} pending={pending} onGraded={refreshChecks} />
          </>
        )}
      </div>
    </AppLayout>
  );
}
