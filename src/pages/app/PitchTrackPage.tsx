import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageBackButton } from '@/components/shared/PageBackButton';
import { LoadingList } from '@/components/shared/LoadingList';
import { usePitchTrack } from '@/hooks/usePitchTrack';
import { Switch } from '@/components/ui/switch';
import { PitchRoadmap } from '@/components/training/PitchRoadmap';

/** Learn Your Pitch: the pitch map is the page. */
export default function PitchTrackPage() {
  const { steps, chapters, latestByChapter, bypass, canViewAll, viewAll, setViewAll, isLoading, loadError, refreshChecks } = usePitchTrack();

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

        {isLoading ? <LoadingList rows={5} /> : (
          <>
            {loadError && <p role="alert" className="mb-4 text-sm text-destructive">Pitch training could not load completely. Refresh to try again.</p>}
            {steps.length === 0 ? (
              <div className="rounded-[var(--radius)] border border-dashed border-border p-8 text-center text-sm text-muted-foreground">Pitch steps are being prepared.</div>
            ) : (
              <PitchRoadmap steps={steps} chapters={chapters} latestByChapter={latestByChapter} viewAll={bypass || viewAll} onGraded={refreshChecks} />
            )}
          </>
        )}
      </div>
    </AppLayout>
  );
}
