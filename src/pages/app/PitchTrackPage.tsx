import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, ChevronDown, ChevronRight, Lock, Map as MapIcon } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageBackButton } from '@/components/shared/PageBackButton';
import { LoadingList } from '@/components/shared/LoadingList';
import { usePitchTrack, type PitchStep } from '@/hooks/usePitchTrack';
import { Switch } from '@/components/ui/switch';
import { ChapterVideoCheck } from '@/components/training/ChapterVideoCheck';
import { PitchRoadmap } from '@/components/training/PitchRoadmap';
import { PITCH_PATH_STYLES, chapterComplete, chapterLocked, chapterLockedLine, currentChapterIndex, getPitchStepPath } from '@/lib/pitchChapters';
import { cn } from '@/lib/utils';

export default function PitchTrackPage() {
  const { steps, chapters, latestByChapter, progress, canViewAll, viewAll, setViewAll, isLoading, loadError, refreshChecks } = usePitchTrack();
  const isPassed = (step: PitchStep) => progress.get(step.id)?.passed === true;
  const current = currentChapterIndex(chapters, latestByChapter);
  // undefined means "nothing tapped yet", so the current chapter is open.
  const [picked, setPicked] = useState<number | null | undefined>(undefined);
  // /app/training/pitch?chapter=5 opens that chapter (when unlocked) and scrolls to it.
  const [searchParams] = useSearchParams();
  const chapterParam = Number(searchParams.get('chapter'));
  const linkedIndex = Number.isInteger(chapterParam) && chapterParam >= 1 && chapterParam <= chapters.length ? chapterParam - 1 : null;
  const openIndex = picked === undefined ? linkedIndex ?? current : picked;
  const scrollToChapter = (number: number) => {
    window.requestAnimationFrame(() => document.getElementById(`pitch-chapter-${number}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  };

  useEffect(() => {
    if (isLoading || linkedIndex === null) return;
    setPicked(undefined);
    scrollToChapter(linkedIndex + 1);
  }, [isLoading, linkedIndex]);

  return (
    <AppLayout>
      <div className="min-h-full bg-[#0D0A08] mx-auto max-w-3xl px-4 py-6">
        <PageBackButton to="/app/training" label="Learn" />
        <PageHeader
          title="Learn Your Pitch"
          context="Finish each chapter to unlock the next."
          action={canViewAll ? (
            // Owner and admin overview only; the switch opens locked chapters for viewing only.
            <div className="flex shrink-0 flex-col items-end gap-1">
              <label className="flex min-h-11 items-center gap-2 text-sm font-medium text-foreground">
                View all
                <Switch checked={viewAll} onCheckedChange={setViewAll} aria-label="View all" />
              </label>
              {viewAll && <p className="text-xs text-muted-foreground">View all is on. Locked chapters are open to view only. Nothing is marked passed.</p>}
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
              <div className="space-y-4">
                {chapters.map((chapter, index) => {
                  // View all opens the reading view only; progression still uses the real chapter lock below.
                  const locked = !viewAll && chapterLocked(chapters, index, latestByChapter);
                  const done = chapterComplete(chapter, latestByChapter);
                  const total = chapter.steps.length;
                  const percent = done ? 100 : 0;
                  const canOpen = !locked;
                  const open = canOpen && openIndex === index;
                  const head = (
                    <>
                      <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold', done && !locked ? 'bg-success/15 text-success' : 'bg-secondary text-muted-foreground')}>
                        {chapter.isRoadmap ? <MapIcon className="h-4 w-4" /> : locked ? <Lock className="h-4 w-4" /> : done ? <Check className="h-4 w-4" /> : chapter.number}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-3">
                          <span className="min-w-0 break-words font-semibold leading-snug text-foreground">{chapter.title}</span>
                          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{chapter.isRoadmap ? 'Interactive Map' : `${total} ${total === 1 ? 'part' : 'parts'}`}</span>
                        </span>
                        {chapter.isRoadmap ? (
                          <span className="mt-1.5 block break-words text-xs leading-snug text-muted-foreground">The whole pitch on one page. Open from day one.</span>
                        ) : locked ? (
                          <span className="mt-1.5 block break-words text-xs leading-snug text-muted-foreground">{chapterLockedLine(chapters, index, latestByChapter)}</span>
                        ) : (
                          <span className="mt-2.5 block h-1 overflow-hidden rounded-full bg-secondary">
                            <span className="block h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
                          </span>
                        )}
                      </span>
                      {canOpen && <ChevronDown className={cn('h-4 w-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')} />}
                    </>
                  );
                  const headClass = 'flex min-h-[80px] w-full items-center gap-4 p-4 text-left';

                  return (
                    <section key={chapter.number} className={cn('rounded-[var(--radius)] border border-border bg-card [&.bg-card]:!border-[rgba(255,106,0,0.18)] shadow-[0_6px_18px_rgba(0,0,0,0.28)]', locked && 'opacity-50')} id={`pitch-chapter-${chapter.number}`} style={{ scrollMarginTop: '5rem' }} aria-label={`Chapter ${chapter.number}`}>
                      {canOpen ? (
                        <button type="button" className={headClass} aria-expanded={open} onClick={() => setPicked(open ? null : index)}>{head}</button>
                      ) : (
                        <div className={headClass}>{head}</div>
                      )}

                      {open && chapter.isRoadmap && (
                        <div className="border-t border-border p-3 sm:p-4">
                          <PitchRoadmap
                            steps={steps}
                            chapters={chapters}
                            latestByChapter={latestByChapter}
                            onSelectPriceSheet={() => {
                              setPicked(4);
                              scrollToChapter(5);
                            }}
                          />
                        </div>
                      )}

                      {open && !chapter.isRoadmap && (
                        <ul className="divide-y divide-border border-t border-border">
                          {chapter.steps.map((step, partIndex) => {
                            // Every part of an open chapter can be read: no part-to-part lock.
                            const unlocked = canOpen;
                            const passed = isPassed(step);
                            const path = getPitchStepPath(step.step_key);
                            const pathStyle = path ? PITCH_PATH_STYLES[path] : null;
                            const row = (
                              <>
                                <span className="w-12 shrink-0 text-xs font-medium text-muted-foreground">Part {partIndex + 1}</span>
                                <span className="min-w-0 flex-1 break-words text-sm leading-snug text-foreground">{step.title}</span>
                                {pathStyle && <span className={cn('shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold leading-tight', pathStyle.pill)}>{pathStyle.shortLabel}</span>}
                                {passed ? <Check className="h-4 w-4 shrink-0 text-success" /> : !unlocked ? <Lock className="h-4 w-4 shrink-0 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />}
                              </>
                            );
                            return (
                              <li key={step.id}>
                                {unlocked ? (
                                  <Link to={`/app/training/pitch/${step.step_key}`} className={cn('flex min-h-[52px] items-center gap-3 px-4 transition-colors hover:bg-secondary', pathStyle?.bar)}>{row}</Link>
                                ) : (
                                  <div className="flex min-h-[52px] items-center gap-3 px-4 opacity-60">{row}</div>
                                )}
                              </li>
                            );
                          })}
                          <ChapterVideoCheck
                            chapter={chapter.number}
                            isLastChapter={index === chapters.length - 1}
                            ready={!chapterLocked(chapters, index, latestByChapter)}
                            latest={latestByChapter.get(chapter.number)}
                            onGraded={async () => {
                              // Keep this chapter open so the result stays on screen after the locks update.
                              setPicked(index);
                              await refreshChecks();
                            }}
                          />
                        </ul>
                      )}
                    </section>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </AppLayout>
  );
}
