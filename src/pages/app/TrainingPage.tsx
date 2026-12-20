import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Lock, Play, Target } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageBackButton } from '@/components/shared/PageBackButton';
import { LoadingList } from '@/components/shared/LoadingList';
import { Button } from '@/components/ui/button';
import { usePitchTrack } from '@/hooks/usePitchTrack';
import { PITCH_CHAPTER_COUNT, currentChapterIndex } from '@/lib/pitchChapters';
import { useNextManualChapter } from '@/hooks/useNextManualChapter';
import { cn } from '@/lib/utils';

interface LearnCardProps {
  title: string;
  description: string;
  to: string;
  locked?: boolean;
  /** Locked cards cannot be previewed. */
  preview?: boolean;
  icon: 'pitch' | 'manual' | 'videos';
}

function LearnCard({ title, description, to, locked = false, icon }: LearnCardProps) {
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

  return locked ? (
    <div className="flex min-h-[104px] items-center gap-4 rounded-[var(--radius)] border border-border bg-card [&.bg-card]:!border-[rgba(255,106,0,0.18)] shadow-[0_6px_18px_rgba(0,0,0,0.28)] p-5 opacity-50">{content}</div>
  ) : (
    <Link to={to} className="flex min-h-[104px] items-center gap-4 rounded-[var(--radius)] border border-border bg-card [&.bg-card]:!border-[rgba(255,106,0,0.18)] shadow-[0_6px_18px_rgba(0,0,0,0.28)] p-5 transition-colors hover:bg-secondary">{content}</Link>
  );
}

export default function TrainingPage() {
  const { complete, isLoading, chapters, latestByChapter, hasStarted, nextStep } = usePitchTrack();
  const nextManualChapter = useNextManualChapter();
  // The locked look follows the person's own pitch progress, leaders included.
  // Overview and role bypasses never open padlocked cards.
  const locked = !complete;
  const currentChapter = currentChapterIndex(chapters, latestByChapter) + 1;
  // Complete means the last chapter's latest video check is at the pass mark.
  const pitchChaptersDone = complete;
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
      <div className="min-h-full bg-[#0D0A08] mx-auto max-w-3xl px-4 py-6">
        <PageBackButton to="/app" label="Home" />
        <PageHeader title="Learn" className="mb-6" />

        {isLoading ? <LoadingList rows={4} /> : (
          <>
            <Button asChild className="mb-7 min-h-14 w-full px-5 text-base [background-image:linear-gradient(135deg,#FF8A33_0%,#FF6A00_52%,#E85D00_100%)] text-white shadow-[0_4px_12px_rgba(255,106,0,0.20)] hover:opacity-95">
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
                preview={false}
                icon="manual"
              />
              <LearnCard
                title="Videos"
                description="Open the training video library"
                to="/app/training/videos"
                locked={locked}
                preview={false}
                icon="videos"
              />
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}
