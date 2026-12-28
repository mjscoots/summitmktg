import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Lock, Play, Target, type LucideIcon } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageBackButton } from '@/components/shared/PageBackButton';
import { LoadingList } from '@/components/shared/LoadingList';
import { Button } from '@/components/ui/button';
import { useNextTrainingStep } from '@/hooks/useNextTrainingStep';
import { ProgressRing } from '@/components/shared/ProgressRing';
import { OBSIDIAN } from '@/lib/obsidian';
import { useAuth } from '@/hooks/useAuth';
import { canSeeManagerTraining } from '@/lib/trainingAccess';
import { ManagerVideoCard } from '@/components/training/ManagerVideoCard';
import { useRookieView } from '@/contexts/RookieViewContext';
import { cn } from '@/lib/utils';

interface LearnCardProps {
  title: string;
  description: string;
  to: string;
  locked?: boolean;
  muted?: boolean;
  /** Locked cards cannot be previewed. */
  preview?: boolean;
  icon: 'pitch' | 'manual' | 'videos';
}

function LearnCard({ title, description, to, locked = false, muted = false, icon }: LearnCardProps) {
  const Icon = icon === 'pitch' ? Target : icon === 'manual' ? BookOpen : Play;
  const content = (
    <>
      <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl', OBSIDIAN.inset, locked ? 'text-muted-foreground' : 'text-[#FF6A00]')}>
        {locked ? <Lock className="h-5 w-5" strokeWidth={1.75} /> : <Icon className="h-5 w-5" strokeWidth={1.75} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-base font-semibold text-foreground">{title}</span>
        <span className="mt-0.5 block text-sm text-muted-foreground">{locked ? 'Complete Learn Your Pitch to unlock' : description}</span>
      </span>
      {!locked && <ArrowRight className="h-5 w-5 shrink-0 text-muted-foreground" />}
    </>
  );

  return locked ? (
    <div className={cn('flex min-h-[76px] items-center gap-3.5 p-4 opacity-50', OBSIDIAN.card)}>{content}</div>
  ) : (
    <Link to={to} className={cn('flex min-h-[76px] items-center gap-3.5 p-4', OBSIDIAN.card, OBSIDIAN.cardHover, muted && 'opacity-60 grayscale')}>{content}</Link>
  );
}

/**
 * Manager Material is blue on purpose (owner, Dec 22 2026), so it never reads as the orange core training.
 * The Blueprint is the only manager card on Learn; the other manager pages stay in the app, reached from Manage.
 */
const MANAGER_MATERIAL: { title: string; description: string; to: string; icon: LucideIcon }[] = [
  { title: 'The Blueprint', description: 'Manager Training Manual', to: '/app/training/manager-manual', icon: BookOpen },
];

function ManagerMaterialCard({ title, description, to, icon: Icon }: (typeof MANAGER_MATERIAL)[number]) {
  return (
    <Link to={to} className="flex min-h-[88px] items-center gap-4 rounded-[var(--radius)] border border-blue-500/40 bg-blue-950/25 p-4 transition-colors hover:bg-blue-950/50">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius)] bg-blue-500/20 text-blue-400"><Icon className="h-5 w-5" /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-base font-semibold text-foreground">{title}</span>
        <span className="mt-0.5 block text-sm text-muted-foreground">{description}</span>
      </span>
      <ArrowRight className="h-5 w-5 shrink-0 text-blue-400" />
    </Link>
  );
}

export default function TrainingPage() {
  const next = useNextTrainingStep();
  const { complete, bypass, isLoading } = next.pitch;
  const { role, profile } = useAuth();
  const { isRookieView } = useRookieView();
  // Never for a first-year rep, and hidden while someone is looking at the app as a rookie.
  const showManagerTraining = canSeeManagerTraining(role, profile?.experience) && !isRookieView;
  const nextManualChapter = next.manual.next;
  // Only first-year reps have to pass Learn Your Pitch before the Sales Manual and Videos open.
  const locked = !complete && !bypass;
  const currentSectionTitle = next.currentSectionTitle;
  // Complete means the last chapter's latest video check is at the pass mark.
  const pitchChaptersDone = complete;
  const { route: continueRoute, title: continueTitle, label: continueLabel, percent, context: continueContext, caption: progressCaption } = next;

  return (
    <AppLayout>
      <div className={cn('mx-auto min-w-0 min-h-full w-full max-w-full overflow-x-hidden px-4 py-4 sm:max-w-3xl sm:py-6', OBSIDIAN.page)}>
        <PageBackButton to="/app" label="Home" />
        <PageHeader title="Learn" className="mb-4 border-none pb-0" />

        {isLoading ? <LoadingList rows={4} /> : (
          <>
            <section aria-label="Next step" className={cn('mb-4 flex items-center gap-4 p-4 sm:gap-5 sm:p-5', OBSIDIAN.card)}>
              <div className="flex shrink-0 flex-col items-center gap-1">
                <ProgressRing percent={percent} size={76} />
                <span className="text-center text-[11px] font-medium leading-tight text-muted-foreground">{progressCaption}</span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#FF6A00]">Next step</p>
                <p className="mt-0.5 line-clamp-2 text-[17px] font-semibold leading-snug text-foreground sm:text-xl">{continueTitle}</p>
                <p className="truncate text-sm text-muted-foreground">{continueContext}</p>
                <Button asChild className={cn('mt-2.5 min-h-11 w-full px-5 text-[15px] font-semibold sm:w-auto sm:min-w-[160px]', OBSIDIAN.primary)}>
                  <Link to={continueRoute}>{continueLabel}<ArrowRight /></Link>
                </Button>
              </div>
            </section>

            <div className="space-y-2.5">
              <LearnCard
                title="Learn Your Pitch"
                description={pitchChaptersDone ? 'Complete' : `Current section: ${currentSectionTitle}`}
                to="/app/training/pitch"
                muted={!pitchChaptersDone}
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

            {!isRookieView && <ManagerVideoCard className="mt-8" />}

            {showManagerTraining && (
              <section className="mt-8 rounded-2xl border border-blue-500/40 bg-blue-950/25 p-4" aria-label="Manager Material">
                <div className="mb-4 flex flex-wrap items-center gap-2">
                  <span className="inline-flex rounded-full bg-blue-500/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-400">Manager Material</span>
                  <span className="text-[13px] text-muted-foreground">For leading a team. First-year reps do not see this.</span>
                </div>
                <div className="grid gap-3">
                  {MANAGER_MATERIAL.map((card) => <ManagerMaterialCard key={card.to} {...card} />)}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </AppLayout>
  );
}
