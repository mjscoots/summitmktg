import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronDown, ChevronRight, Lock } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageBackButton } from '@/components/shared/PageBackButton';
import { LoadingList } from '@/components/shared/LoadingList';
import { pitchStepUnlocked, stepRequiresPass, usePitchTrack, type PitchStep } from '@/hooks/usePitchTrack';
import { usePitchChapterChecks } from '@/hooks/usePitchChapterChecks';
import { ChapterVideoCheck } from '@/components/training/ChapterVideoCheck';
import { buildPitchChapters, chapterCheckPassed, chapterComplete, chapterLocked, chapterLockedLine, chapterPartCount, currentChapterIndex } from '@/lib/pitchChapters';
import { cn } from '@/lib/utils';

export default function PitchTrackPage() {
  const { steps, progress, bypass, isLoading, loadError } = usePitchTrack();
  const isPassed = (step: PitchStep) => progress.get(step.id)?.passed === true;
  const chapters = buildPitchChapters(steps);
  const { latestByChapter, refresh: refreshChecks } = usePitchChapterChecks();
  const current = currentChapterIndex(chapters, stepRequiresPass, isPassed, latestByChapter);
  // undefined means "nothing tapped yet", so the current chapter is open.
  const [picked, setPicked] = useState<number | null | undefined>(undefined);
  const openIndex = picked === undefined ? current : picked;

  return (
    <AppLayout>
      <div className="mx-auto max-w-3xl px-4 py-6">
        <PageBackButton to="/app/training" label="Learn" />
        <PageHeader title="Learn Your Pitch" context="Finish each chapter to unlock the next." className="mb-6" />

        {isLoading ? <LoadingList rows={5} /> : (
          <>
            {loadError && <p role="alert" className="mb-4 text-sm text-destructive">Pitch training could not load completely. Refresh to try again.</p>}
            {steps.length === 0 ? (
              <div className="rounded-[var(--radius)] border border-dashed border-border p-8 text-center text-sm text-muted-foreground">Pitch steps are being prepared.</div>
            ) : (
              <div className="space-y-4">
                {chapters.map((chapter, index) => {
                  const locked = chapterLocked(chapters, index, stepRequiresPass, isPassed, latestByChapter);
                  const partsDone = chapterComplete(chapter, stepRequiresPass, isPassed);
                  const done = partsDone && chapterCheckPassed(latestByChapter, chapter.number);
                  const count = chapterPartCount(chapter, stepRequiresPass, isPassed);
                  const percent = count.total > 0 ? Math.round((count.done / count.total) * 100) : 0;
                  const canOpen = !locked || bypass;
                  const open = canOpen && openIndex === index;
                  const head = (
                    <>
                      <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold', done && !locked ? 'bg-success/15 text-success' : 'bg-secondary text-muted-foreground')}>
                        {locked ? <Lock className="h-4 w-4" /> : done ? <Check className="h-4 w-4" /> : chapter.number}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-3">
                          <span className="min-w-0 truncate font-semibold text-foreground">{chapter.title}</span>
                          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{count.done} of {count.total} parts</span>
                        </span>
                        {locked ? (
                          <span className="mt-1.5 block truncate text-xs text-muted-foreground">{chapterLockedLine(chapters, index, stepRequiresPass, isPassed)}</span>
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
                    <section key={chapter.number} className={cn('rounded-[var(--radius)] border border-border bg-card', locked && 'opacity-50')} aria-label={`Chapter ${chapter.number}`}>
                      {canOpen ? (
                        <button type="button" className={headClass} aria-expanded={open} onClick={() => setPicked(open ? null : index)}>{head}</button>
                      ) : (
                        <div className={headClass}>{head}</div>
                      )}

                      {open && (
                        <ul className="divide-y divide-border border-t border-border">
                          {chapter.steps.map((step, partIndex) => {
                            const unlocked = pitchStepUnlocked(step, steps, progress, bypass);
                            const passed = isPassed(step);
                            const row = (
                              <>
                                <span className="w-12 shrink-0 text-xs font-medium text-muted-foreground">Part {partIndex + 1}</span>
                                <span className="min-w-0 flex-1 truncate text-sm text-foreground">{step.title}</span>
                                {passed ? <Check className="h-4 w-4 shrink-0 text-success" /> : !unlocked ? <Lock className="h-4 w-4 shrink-0 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />}
                              </>
                            );
                            return (
                              <li key={step.id}>
                                {unlocked ? (
                                  <Link to={`/app/training/pitch/${step.step_key}`} className="flex min-h-[52px] items-center gap-3 px-4 transition-colors hover:bg-secondary">{row}</Link>
                                ) : (
                                  <div className="flex min-h-[52px] items-center gap-3 px-4 opacity-60">{row}</div>
                                )}
                              </li>
                            );
                          })}
                          <ChapterVideoCheck
                            chapter={chapter.number}
                            isLastChapter={index === chapters.length - 1}
                            ready={partsDone || bypass}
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
