import { Link } from 'react-router-dom';
import { Check, ChevronRight, Lock } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageBackButton } from '@/components/shared/PageBackButton';
import { LoadingList } from '@/components/shared/LoadingList';
import { pitchStepUnlocked, stepRequiresPass, usePitchTrack, type PitchStep } from '@/hooks/usePitchTrack';
import { cn } from '@/lib/utils';

const SECTIONS = [
  { key: 'intro', label: 'Intro' },
  { key: 'fresh', label: 'Fresh / DIY path' },
  { key: 'switchover', label: 'Switchover path' },
  { key: 'close', label: 'Close' },
  { key: 'backyard', label: 'Backyard' },
  { key: 'objections', label: 'Objections and new closes' },
] as const;

function RoadmapStep({ step, passed }: { step: PitchStep; passed: boolean }) {
  return (
    <div className={cn('flex items-center gap-2 rounded-lg border px-3 py-2 text-xs', passed ? 'border-success/40 bg-success/15 text-success' : 'border-border bg-card text-muted-foreground')}>
      <span className={cn('flex h-4 w-4 items-center justify-center rounded-full border', passed && 'border-success bg-success text-success-foreground')}>
        {passed && <Check className="h-3 w-3" />}
      </span>
      <span>{step.title}</span>
    </div>
  );
}

export default function PitchTrackPage() {
  const { steps, progress, bypass, isLoading, loadError, passedCount, totalSteps } = usePitchTrack();
  const intro = steps.filter((step) => step.section === 'intro');
  const fresh = steps.filter((step) => step.section === 'fresh');
  const switchover = steps.filter((step) => step.section === 'switchover');
  const ending = steps.filter((step) => ['close', 'backyard', 'objections'].includes(step.section));

  return (
    <AppLayout>
      <div className="mx-auto max-w-4xl px-4 py-6">
        <PageBackButton to="/app/training" label="Learn" />
        <PageHeader title="Learn Your Pitch" context="Pass each step in order to unlock the Sales Manual and Videos." className="mb-6" />

        {isLoading ? <LoadingList rows={5} /> : (
          <>
            {steps.length > 0 && (
              <section className="mb-8 rounded-[var(--radius)] border border-border bg-card p-4" aria-label="Pitch roadmap">
                <div className="space-y-3">
                  {intro.length > 0 && <div>{intro.map((step) => <RoadmapStep key={step.id} step={step} passed={Boolean(progress.get(step.id)?.passed)} />)}</div>}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-2">
                      <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Fresh / DIY</h2>
                      {fresh.map((step) => <RoadmapStep key={step.id} step={step} passed={Boolean(progress.get(step.id)?.passed)} />)}
                    </div>
                    <div className="space-y-2">
                      <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Switchover</h2>
                      {switchover.map((step) => <RoadmapStep key={step.id} step={step} passed={Boolean(progress.get(step.id)?.passed)} />)}
                    </div>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {ending.map((step) => <RoadmapStep key={step.id} step={step} passed={Boolean(progress.get(step.id)?.passed)} />)}
                  </div>
                </div>
              </section>
            )}

            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-foreground">Your steps</h2>
              <p className="text-sm tabular-nums text-muted-foreground">{passedCount} of {totalSteps} steps passed</p>
            </div>

            {loadError && <p role="alert" className="mb-4 text-sm text-destructive">Pitch training could not load completely. Refresh to try again.</p>}
            {steps.length === 0 ? (
              <div className="rounded-[var(--radius)] border border-dashed border-border p-8 text-center text-sm text-muted-foreground">Pitch steps are being prepared.</div>
            ) : (
              <div className="space-y-7">
                {SECTIONS.map((section) => {
                  const sectionSteps = steps.filter((step) => step.section === section.key);
                  if (!sectionSteps.length) return null;
                  return (
                    <section key={section.key}>
                      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">{section.label}</h2>
                      <div className="space-y-2">
                        {sectionSteps.map((step) => {
                          const index = steps.findIndex((candidate) => candidate.id === step.id);
                          const unlocked = pitchStepUnlocked(step, steps, progress, bypass);
                          const passed = Boolean(progress.get(step.id)?.passed);
                          const previous = steps[index - 1];
                          const content = (
                            <>
                              <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-full', passed ? 'bg-success/15 text-success' : 'bg-secondary text-muted-foreground')}>
                                {passed ? <Check className="h-4 w-4" /> : !unlocked ? <Lock className="h-4 w-4" /> : <span className="text-xs font-semibold">{index + 1}</span>}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block font-medium text-foreground">{step.title}</span>
                                {!unlocked && <span className="mt-0.5 block text-xs text-muted-foreground">Pass {previous?.title ?? 'the previous step'} to unlock</span>}
                                {unlocked && !stepRequiresPass(step) && <span className="mt-0.5 block text-xs text-muted-foreground">Content coming</span>}
                              </span>
                              {unlocked && <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />}
                            </>
                          );
                          return unlocked ? (
                            <Link key={step.id} to={`/app/training/pitch/${step.step_key}`} className="flex min-h-[68px] items-center gap-3 rounded-[var(--radius)] border border-border bg-card p-4 transition-colors hover:bg-secondary">{content}</Link>
                          ) : (
                            <div key={step.id} className="flex min-h-[68px] items-center gap-3 rounded-[var(--radius)] border border-border bg-card p-4 opacity-60">{content}</div>
                          );
                        })}
                      </div>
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
