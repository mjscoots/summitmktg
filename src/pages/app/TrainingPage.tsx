import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Lock, Play, Target } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageBackButton } from '@/components/shared/PageBackButton';
import { LoadingList } from '@/components/shared/LoadingList';
import { Button } from '@/components/ui/button';
import { usePitchTrack } from '@/hooks/usePitchTrack';
import { useNextManualChapter } from '@/hooks/useNextManualChapter';
import { cn } from '@/lib/utils';

interface LearnCardProps {
  title: string;
  description: string;
  to: string;
  locked?: boolean;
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
        <span className="mt-1 block text-sm text-muted-foreground">{locked ? 'Unlocks when you pass Learn Your Pitch' : description}</span>
      </span>
      {!locked && <ArrowRight className="h-5 w-5 shrink-0 text-muted-foreground" />}
    </>
  );

  return locked ? (
    <div className="flex min-h-[104px] items-center gap-4 rounded-[var(--radius)] border border-border bg-card p-5 opacity-70">{content}</div>
  ) : (
    <Link to={to} className="flex min-h-[104px] items-center gap-4 rounded-[var(--radius)] border border-border bg-card p-5 transition-colors hover:bg-secondary">{content}</Link>
  );
}

export default function TrainingPage() {
  const { complete, bypass: bypassLocks, isLoading, passedCount, totalSteps, hasStarted, nextStep } = usePitchTrack();
  const nextManualChapter = useNextManualChapter();
  const unlocked = complete || bypassLocks;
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
        <PageHeader title="Learn" context="Build your pitch, then open the manual and videos." className="mb-6" />

        {isLoading ? <LoadingList rows={4} /> : (
          <>
            <Button asChild className="mb-7 min-h-14 w-full px-5 text-base">
              <Link to={continueRoute}>{continueLabel}<ArrowRight /></Link>
            </Button>

            <div className="space-y-4">
              <LearnCard
                title="Learn Your Pitch"
                description={`${passedCount} of ${totalSteps} steps passed`}
                to="/app/training/pitch"
                icon="pitch"
              />
              <LearnCard
                title="Sales Manual"
                description={nextManualChapter ? `Next: ${nextManualChapter.title}` : 'Open the chapter list'}
                to="/app/training/summer-sales-manual"
                locked={!unlocked}
                icon="manual"
              />
              <LearnCard
                title="Videos"
                description="Open the training video library"
                to="/app/training/videos"
                locked={!unlocked}
                icon="videos"
              />
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}
