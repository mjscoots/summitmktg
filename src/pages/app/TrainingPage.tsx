import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Lock, Play, Target, type LucideIcon } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageBackButton } from '@/components/shared/PageBackButton';
import { LoadingList } from '@/components/shared/LoadingList';
import { Button } from '@/components/ui/button';
import { usePitchTrack } from '@/hooks/usePitchTrack';
import { useAuth } from '@/hooks/useAuth';
import { canSeeManagerTraining } from '@/lib/trainingAccess';
import { useRookieView } from '@/contexts/RookieViewContext';
import { chapterComplete, currentChapterIndex } from '@/lib/pitchChapters';
import { useManualProgress } from '@/hooks/useNextManualChapter';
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
    <Link to={to} className={cn("flex min-h-[104px] items-center gap-4 rounded-[var(--radius)] border border-border bg-card [&.bg-card]:!border-[rgba(255,106,0,0.18)] shadow-[0_6px_18px_rgba(0,0,0,0.28)] p-5 transition-colors hover:bg-secondary", muted && 'opacity-60 grayscale')}>{content}</Link>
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

const RING_RADIUS = 34;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

/** Real progress as a ring: the arc sweeps in once when the card appears. */
function ProgressRing({ percent }: { percent: number }) {
  const [drawn, setDrawn] = useState(0);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setDrawn(percent));
    return () => cancelAnimationFrame(frame);
  }, [percent]);
  return (
    <span className="relative flex h-[84px] w-[84px] shrink-0 items-center justify-center" role="img" aria-label={`${percent}% complete`}>
      <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="40" cy="40" r={RING_RADIUS} fill="none" stroke="rgba(255,255,255,0.09)" strokeWidth="7" />
        <circle
          cx="40" cy="40" r={RING_RADIUS} fill="none" stroke="#FF6A00" strokeWidth="7" strokeLinecap="round"
          strokeDasharray={RING_LENGTH}
          strokeDashoffset={RING_LENGTH * (1 - drawn / 100)}
          className="transition-[stroke-dashoffset] duration-700 ease-out motion-reduce:transition-none"
        />
      </svg>
      <span className="absolute text-lg font-bold tabular-nums text-foreground">{percent}%</span>
    </span>
  );
}

export default function TrainingPage() {
  const { complete, bypass, isLoading, chapters, latestByChapter, hasStarted, nextStep } = usePitchTrack();
  const { role, profile } = useAuth();
  const { isRookieView } = useRookieView();
  // Never for a first-year rep, and hidden while someone is looking at the app as a rookie.
  const showManagerTraining = canSeeManagerTraining(role, profile?.experience) && !isRookieView;
  const manual = useManualProgress();
  const nextManualChapter = manual.next;
  // Only first-year reps have to pass Learn Your Pitch before the Sales Manual and Videos open.
  const locked = !complete && !bypass;
  const currentSectionTitle = chapters[currentChapterIndex(chapters, latestByChapter)]?.title ?? 'Intro';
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
  const continueLabel = !hasStarted && !complete ? 'Start' : 'Continue';
  // The ring follows the same track as the next step: pitch sections until they are all passed, then Sales Manual lessons.
  const pitchPassed = chapters.filter((chapter) => chapterComplete(chapter, latestByChapter)).length;
  const done = complete ? manual.completedCount : pitchPassed;
  const total = complete ? manual.totalCount : chapters.length;
  const percent = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
  const continueTrack = complete ? 'Sales Manual' : 'Learn Your Pitch';
  // When the title is already the track's name, the line under it says where the person is instead of repeating it.
  const continueContext = continueTitle !== continueTrack ? continueTrack : complete ? 'Open the chapter list' : `Current section: ${currentSectionTitle}`;
  const progressCaption = total > 0 ? `${done} of ${total} ${complete ? 'lessons' : 'chapters'}` : complete ? 'Sales Manual' : 'Learn Your Pitch';

  return (
    <AppLayout>
      <div className="min-h-full bg-[#0D0A08] mx-auto max-w-3xl px-4 py-6">
        <PageBackButton to="/app" label="Home" />
        <PageHeader title="Learn" className="mb-6" />

        {isLoading ? <LoadingList rows={4} /> : (
          <>
            <section aria-label="Next step" className="mb-7 flex items-center gap-4 rounded-[var(--radius)] border border-[rgba(255,106,0,0.32)] bg-[linear-gradient(135deg,rgba(255,106,0,0.12)_0%,rgba(255,106,0,0.03)_55%,rgba(255,106,0,0)_100%)] p-4 shadow-[0_6px_18px_rgba(0,0,0,0.28)] sm:gap-6 sm:p-5">
              <div className="flex shrink-0 flex-col items-center gap-1.5">
                <ProgressRing percent={percent} />
                <span className="text-center text-[11px] font-medium leading-tight text-muted-foreground">{progressCaption}</span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#FF6A00]">Next step</p>
                <p className="mt-1 line-clamp-2 text-lg font-semibold leading-snug text-foreground sm:text-xl">{continueTitle}</p>
                <p className="mt-0.5 truncate text-sm text-muted-foreground">{continueContext}</p>
                <Button asChild className="mt-3 min-h-11 w-full px-5 text-base font-semibold [background-image:linear-gradient(135deg,#FF8A33_0%,#FF6A00_52%,#E85D00_100%)] text-white shadow-[0_4px_12px_rgba(255,106,0,0.20)] hover:opacity-95 sm:w-auto sm:min-w-[160px]">
                  <Link to={continueRoute}>{continueLabel}<ArrowRight /></Link>
                </Button>
              </div>
            </section>

            <div className="space-y-4">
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

            {showManagerTraining && (
              <section className="mt-10 rounded-[var(--radius)] border border-blue-500/40 bg-blue-950/25 p-4" aria-label="Manager Material">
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
