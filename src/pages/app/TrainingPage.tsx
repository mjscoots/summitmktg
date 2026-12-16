import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Lock, Play, Target } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageBackButton } from '@/components/shared/PageBackButton';
import { LoadingList } from '@/components/shared/LoadingList';
import { Button } from '@/components/ui/button';
import { stepRequiresPass, usePitchTrack, type PitchStep } from '@/hooks/usePitchTrack';
import { PITCH_CHAPTER_COUNT, buildPitchChapters, chapterCheckPassed, currentChapterIndex } from '@/lib/pitchChapters';
import { usePitchChapterChecks } from '@/hooks/usePitchChapterChecks';
import { useNextManualChapter } from '@/hooks/useNextManualChapter';
import { cn } from '@/lib/utils';

interface LearnCardProps {
  title: string;
  description: string;
  to: string;
  locked?: boolean;
  /** A locked card stays tappable for leaders so they can preview it. */
  preview?: boolean;
  icon: 'pitch' | 'manual' | 'videos';
}

function LearnCard({ title, description, to, locked = false, preview = false, icon }: LearnCardProps) {
  const Icon = icon === 'pitch' ? Target : icon === 'manual' ? BookOpen : Play;
  const content = (
    <>
      <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius)]', locked ? 'bg-secondary text-muted-foreground' : 'bg-primary/15 text-primary')}>
        {locked ? <Lock className="h-5 w-5" /> : <Icon className="h-5 w-5" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-semibold text-foreground">{title}</span>
        <span className="mt-1 block text-sm text-muted-foreground">{locked ? 'Complete Learn Your Pitch to unlock' : description}</span>
      </span>
      {!locked && <ArrowRight className="h-5 w-5 shrink-0 text-muted-foreground" />}
    </>
  );

  return locked && !preview ? (
    <div className="flex min-h-[104px] items-center gap-4 rounded-[var(--radius)] border border-border bg-card p-5 opacity-50">{content}</div>
  ) : locked ? (
    <Link to={to} className="flex min-h-[104px] items-center gap-4 rounded-[var(--radius)] border border-border bg-card p-5 opacity-50">{content}</Link>
  ) : (
    <Link to={to} className="flex min-h-[104px] items-center gap-4 rounded-[var(--radius)] border border-border bg-card p-5 transition-colors hover:bg-secondary">{content}</Link>
  );
}

export default function TrainingPage() {
  const { complete, bypass: bypassLocks, isLoading, steps, progress, hasStarted, nextStep } = usePitchTrack();
  const nextManualChapter = useNextManualChapter();
  // The locked look follows the person's own pitch progress, leaders included.
  const locked = !complete;
  const { latestByChapter } = usePitchChapterChecks();
  const currentChapter = currentChapterIndex(
    buildPitchChapters(steps),
    stepRequiresPass,
    (step: PitchStep) => progress.get(step.id)?.passed === true,
    latestByChapter,
  ) + 1;
  // The card reads Complete only once the last chapter's video check is passed too.
  const pitchChaptersDone = complete && chapterCheckPassed(latestByChapter, PITCH_CHAPTER_COUNT);
  const continueRoute = !complete && nextStep
    ? `/app/training/pitch/${nextStep.step_key}`
    : complete
      ? nextManualChapter?.route ?? '/app/training/summer-sales-manual'
      : '/app/training/pitch';
  const continueTitle = !complete && nextStep
    ? nextStep.title
    : complete
      ? nextManualChapter?.title ?? 'Sales Manual'
      : 'Learn Your Pitch';
  const continueLabel = !hasStarted && !complete ? 'Start' : `Continue: ${continueTitle}`;

  return (
    <AppLayout>
      <div className="mx-auto max-w-3xl px-4 py-6">
        <PageBackButton to="/app" label="Home" />
        <PageHeader title="Learn" className="mb-6" />

        {isLoading ? <LoadingList rows={4} /> : (
          <>
            <Button asChild className="mb-7 min-h-14 w-full px-5 text-base">
              <Link to={continueRoute}>{continueLabel}<ArrowRight /></Link>
            </Button>

            <div className="space-y-4">
              <LearnCard
                title="Learn Your Pitch"
                description={pitchChaptersDone ? 'Complete' : `Chapter ${currentChapter} of ${PITCH_CHAPTER_COUNT}`}
                to="/app/training/pitch"
                icon="pitch"
              />
              <LearnCard
                title="Sales Manual"
                description={nextManualChapter ? `Next: ${nextManualChapter.title}` : 'Open the chapter list'}
                to="/app/training/summer-sales-manual"
                locked={locked}
                preview={bypassLocks}
                icon="manual"
              />
              <LearnCard
                title="Videos"
                description="Open the training video library"
                to="/app/training/videos"
                locked={locked}
                preview={bypassLocks}
                icon="videos"
              />
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}
