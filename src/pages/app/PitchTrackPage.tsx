import { lazy, Suspense, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Phone, ScrollText } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageBackButton } from '@/components/shared/PageBackButton';
import { usePitchTrack } from '@/hooks/usePitchTrack';
import { usePitchRookieView } from '@/hooks/usePitchRookieView';
import { PitchRoadmap } from '@/components/training/PitchRoadmap';
import { FullPitchScriptView } from '@/components/training/FullPitchScriptView';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { primeSpeech } from '@/lib/voiceSpeech';
import { PITCH_CHAPTERS, chapterComplete, currentChapterIndex } from '@/lib/pitchChapters';

const VoiceCallModal = lazy(() => import('@/components/ask/VoiceCallModal'));

/** Learn Your Pitch: the pitch map is the page. */
export default function PitchTrackPage() {
  const { steps, chapters, latestByChapter, bypass, stepsLoading, checksLoading, loadError, refreshChecks } = usePitchTrack();
  // Managers and up can switch on Rookie view to see the page locked the way a first-year rep
  // with the same video checks sees it. It changes what is shown here only, never any progress.
  const { canRookieView, rookieView, setRookieView } = usePitchRookieView();
  const allOpen = bypass && !rookieView;
  // Door Practice by voice: the same AI homeowner as Ask Trinity practice, as a live call.
  const [voiceCall, setVoiceCall] = useState(false);
  // "Full script" swaps the map for the whole pitch on one page. It lives in the address, so Back returns to the map.
  const [searchParams, setSearchParams] = useSearchParams();
  const fullScript = searchParams.get('view') === 'script';
  const toggleFullScript = () => setSearchParams((previous) => {
    const next = new URLSearchParams(previous);
    if (fullScript) next.delete('view'); else next.set('view', 'script');
    return next;
  });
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
          context={allOpen ? 'Every section is open. Video checks are optional practice.' : 'Pass each video check to unlock the next section.'}
          action={canRookieView ? (
            <div className="flex shrink-0 flex-col items-start gap-1 sm:items-end">
              <label className="flex min-h-11 items-center gap-2 text-sm font-medium text-foreground">
                Rookie view
                <Switch checked={rookieView} onCheckedChange={setRookieView} aria-label="Rookie view" />
              </label>
              {rookieView && <p className="max-w-[16rem] text-xs text-muted-foreground sm:text-right">Rookie view is on. This is what a first-year rep sees. Nothing is changed.</p>}
            </div>
          ) : undefined}
          className="mb-6"
        />

        <div className="mb-4 flex flex-wrap gap-2">
          <Button
            variant="outline"
            aria-pressed={fullScript}
            onClick={toggleFullScript}
            className={cn('min-h-11', fullScript ? 'border-[#FF6A00] bg-[#FF6A00]/15 text-[#FF8A33] hover:bg-[#FF6A00]/20 hover:text-[#FF8A33]' : 'border-white/20 text-foreground')}
          >
            <ScrollText className="h-4 w-4" aria-hidden />
            Full script
          </Button>
          <Button
            variant="outline"
            onClick={() => { primeSpeech(); setVoiceCall(true); }}
            className="min-h-11 border-[#FF6A00]/50 text-[#FF6A00] hover:bg-[#FF6A00]/10 hover:text-[#FF6A00]"
          >
            <Phone className="h-4 w-4" aria-hidden />
            Voice Practice Call
          </Button>
        </div>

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
            {fullScript
              ? <FullPitchScriptView chapters={chapters} latestByChapter={latestByChapter} allOpen={allOpen} pending={pending} />
              : <PitchRoadmap steps={steps} chapters={chapters} latestByChapter={latestByChapter} allOpen={allOpen} pending={pending} onGraded={refreshChecks} />}
          </>
        )}
      </div>
      {voiceCall && (
        <Suspense fallback={null}>
          <VoiceCallModal initialMode="practice" autoStart onClose={() => setVoiceCall(false)} />
        </Suspense>
      )}
    </AppLayout>
  );
}
