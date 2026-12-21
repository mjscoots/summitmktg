import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Lock, Map as MapIcon } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageBackButton } from '@/components/shared/PageBackButton';
import { LoadingList } from '@/components/shared/LoadingList';
import { Button } from '@/components/ui/button';
import { PitchScript } from '@/components/training/PitchScript';
// Parts are read only since Dec 16: the one recorder is the chapter video check. The component file stays.
// import { PitchPracticeRecorder } from '@/components/training/PitchPracticeRecorder';
import { pitchStepUnlocked, usePitchTrack } from '@/hooks/usePitchTrack';
import { PitchRoadmap } from '@/components/training/PitchRoadmap';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { PITCH_PATH_STYLES, chapterLockedLine, getPitchStepPath } from '@/lib/pitchChapters';
import { cn } from '@/lib/utils';

export default function PitchStepPage() {
  const { stepKey } = useParams();
  const { steps, chapters, latestByChapter, progress, complete, isLoading, viewAll } = usePitchTrack();
  const step = steps.find((candidate) => candidate.step_key === stepKey);
  const chapterIndex = step ? chapters.findIndex((chapter) => chapter.steps.some((candidate) => candidate.id === step.id)) : -1;
  const chapter = chapterIndex >= 0 ? chapters[chapterIndex] : null;
  const partIndex = step && chapter ? chapter.steps.findIndex((candidate) => candidate.id === step.id) : -1;
  // Next stays inside the chapter; after the last part it returns to the chapter list.
  const next = chapter && partIndex >= 0 ? chapter.steps[partIndex + 1] ?? null : null;
  const unlocked = step ? pitchStepUnlocked(step, steps, latestByChapter, viewAll) : false;
  const passed = step ? Boolean(progress.get(step.id)?.passed) : false;
  const isLast = Boolean(step && steps[steps.length - 1]?.id === step.id);
  const [mapOpen, setMapOpen] = useState(false);
  const path = step ? getPitchStepPath(step.step_key) : null;
  const pathStyle = path ? PITCH_PATH_STYLES[path] : null;
  // The top bar of every lesson: Back on the left, the pitch map on the right.
  const topBar = step ? (
    <div className="mb-2 flex items-start justify-between gap-3 text-left">
      <PageBackButton to="/app/training/pitch" label="Learn Your Pitch" />
      <Button type="button" variant="outline" size="sm" className="ml-auto min-h-11 gap-1.5 border-white/15 bg-transparent text-foreground" onClick={() => setMapOpen(true)}>
        <MapIcon className="h-4 w-4" />Map
      </Button>
      <Dialog open={mapOpen} onOpenChange={setMapOpen}>
        <DialogContent className="max-h-[85vh] w-[calc(100vw-1.5rem)] max-w-lg overflow-y-auto rounded-2xl border-white/10 bg-[#15151e] p-4 text-white sm:p-6">
          <DialogHeader className="text-left">
            <DialogTitle className="text-white">Pitch map</DialogTitle>
            <DialogDescription className="text-white/60">Tap any step to open it.</DialogDescription>
          </DialogHeader>
          <PitchRoadmap steps={steps} chapters={chapters} latestByChapter={latestByChapter} currentStepKey={step.step_key} onNavigate={() => setMapOpen(false)} />
        </DialogContent>
      </Dialog>
    </div>
  ) : null;

  if (isLoading) return <AppLayout><div className="min-h-full bg-[#0D0A08]"><LoadingList rows={5} className="mx-auto max-w-3xl py-8" /></div></AppLayout>;

  if (!step) {
    return (
      <AppLayout>
        <div className="min-h-full bg-[#0D0A08] mx-auto max-w-2xl px-4 py-10 text-center">
          <h1 className="text-xl font-semibold text-foreground">Pitch step not found</h1>
          <Button asChild variant="outline" className="mt-5 min-h-11"><Link to="/app/training/pitch">Back to Learn Your Pitch</Link></Button>
        </div>
      </AppLayout>
    );
  }

  if (!unlocked) {
    return (
      <AppLayout>
        <div className="min-h-full bg-[#0D0A08] mx-auto max-w-2xl px-4 py-10 text-center">
          {topBar}
          <Lock className="mx-auto mb-4 h-9 w-9 text-muted-foreground" />
          <PageHeader title={step.title} context={chapterLockedLine(chapters, chapterIndex, latestByChapter) || 'Finish the chapter before this one to unlock'} className="mb-6 text-left" />
          <Button asChild className="min-h-11 [background-image:linear-gradient(135deg,#FF8A33_0%,#FF6A00_52%,#E85D00_100%)] text-white shadow-[0_4px_12px_rgba(255,106,0,0.20)] hover:opacity-95"><Link to="/app/training/pitch">Back to Learn Your Pitch</Link></Button>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="min-h-full bg-[#0D0A08] mx-auto max-w-3xl px-4 py-6">
        {topBar}
        {pathStyle && <span className={cn('mb-2 inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold', pathStyle.pill)}>{pathStyle.label}</span>}
        <PageHeader title={step.title} className="mb-6" />

        {step.script_md?.trim() ? (
          <div className={cn('rounded-[var(--radius)] border border-border bg-card shadow-[0_6px_18px_rgba(0,0,0,0.28)] p-5 sm:p-6', pathStyle ? pathStyle.cardBorder : '[&.bg-card]:!border-[rgba(255,106,0,0.18)]')}>
            <PitchScript source={step.script_md} />
          </div>
        ) : (
          <div className="rounded-[var(--radius)] border border-dashed border-border p-8 text-center text-muted-foreground">Content coming</div>
        )}

        {step.coaching_md?.trim() && (
          <section className="mt-5 rounded-[var(--radius)] border border-border bg-secondary/40 p-5">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-foreground">What to hit</h2>
            <PitchScript source={step.coaching_md} className="text-sm leading-6" />
          </section>
        )}

        {passed && (
          <p className="mt-5 flex items-center gap-2 text-sm font-medium text-success"><CheckCircle2 className="h-4 w-4" />Step passed</p>
        )}

        <div className="mt-8 flex items-center justify-between gap-3">
          <Button asChild variant="outline" className="min-h-11">
            <Link to="/app/training/pitch"><ArrowLeft />Steps</Link>
          </Button>
          <Button asChild className="min-h-11 [background-image:linear-gradient(135deg,#FF8A33_0%,#FF6A00_52%,#E85D00_100%)] text-white shadow-[0_4px_12px_rgba(255,106,0,0.20)] hover:opacity-95">
            <Link to={next ? `/app/training/pitch/${next.step_key}` : '/app/training/pitch'}>Next<ArrowRight /></Link>
          </Button>
        </div>

        {isLast && complete && (
          <div className="mt-8 rounded-[var(--radius)] border border-success/40 bg-success/10 p-5 text-center">
            <CheckCircle2 className="mx-auto mb-3 h-8 w-8 text-success" />
            <p className="font-semibold text-foreground">Learn Your Pitch complete. Sales Manual and Videos are unlocked.</p>
            <Button asChild className="mt-4 min-h-11 [background-image:linear-gradient(135deg,#FF8A33_0%,#FF6A00_52%,#E85D00_100%)] text-white shadow-[0_4px_12px_rgba(255,106,0,0.20)] hover:opacity-95"><Link to="/app/training/summer-sales-manual">Open Sales Manual</Link></Button>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
