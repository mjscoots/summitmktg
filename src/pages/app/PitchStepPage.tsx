import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Lock } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageBackButton } from '@/components/shared/PageBackButton';
import { LoadingList } from '@/components/shared/LoadingList';
import { Button } from '@/components/ui/button';
import { PitchScript } from '@/components/training/PitchScript';
import { PitchPracticeRecorder } from '@/components/training/PitchPracticeRecorder';
import { pitchStepUnlocked, stepRequiresPass, usePitchTrack } from '@/hooks/usePitchTrack';

export default function PitchStepPage() {
  const { stepKey } = useParams();
  const { steps, progress, bypass, isLoading, refresh } = usePitchTrack();
  const step = steps.find((candidate) => candidate.step_key === stepKey);
  const index = step ? steps.findIndex((candidate) => candidate.id === step.id) : -1;
  const previous = index > 0 ? steps[index - 1] : null;
  const next = index >= 0 ? steps[index + 1] : null;
  const unlocked = step ? pitchStepUnlocked(step, steps, progress, bypass) : false;
  const passed = step ? Boolean(progress.get(step.id)?.passed) : false;
  const requiresPass = step ? stepRequiresPass(step) : false;
  const canContinue = bypass || !requiresPass || passed;
  const isLast = Boolean(step && index === steps.length - 1);

  if (isLoading) return <AppLayout><LoadingList rows={5} className="mx-auto max-w-3xl py-8" /></AppLayout>;

  if (!step) {
    return (
      <AppLayout>
        <div className="mx-auto max-w-2xl px-4 py-10 text-center">
          <h1 className="text-xl font-semibold text-foreground">Pitch step not found</h1>
          <Button asChild variant="outline" className="mt-5 min-h-11"><Link to="/app/training/pitch">Back to Learn Your Pitch</Link></Button>
        </div>
      </AppLayout>
    );
  }

  if (!unlocked) {
    return (
      <AppLayout>
        <div className="mx-auto max-w-2xl px-4 py-10 text-center">
          <Lock className="mx-auto mb-4 h-9 w-9 text-muted-foreground" />
          <PageHeader title={step.title} context={`Pass ${previous?.title ?? 'the previous step'} to unlock`} className="mb-6 text-left" />
          <Button asChild className="min-h-11"><Link to="/app/training/pitch">Back to Learn Your Pitch</Link></Button>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="mx-auto max-w-3xl px-4 py-6">
        <PageBackButton to="/app/training/pitch" label="Learn Your Pitch" />
        <PageHeader title={step.title} className="mb-6" />

        {step.script_md?.trim() ? (
          <div className="rounded-[var(--radius)] border border-border bg-card p-5 sm:p-6">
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

        {step.script_md?.trim() && step.is_gated && (
          <div className="mt-6">
            <PitchPracticeRecorder stepKey={step.step_key} stepId={step.id} onGraded={refresh} />
          </div>
        )}

        {passed && (
          <p className="mt-5 flex items-center gap-2 text-sm font-medium text-success"><CheckCircle2 className="h-4 w-4" />Step passed</p>
        )}

        <div className="mt-8 flex items-center justify-between gap-3">
          <Button asChild variant="outline" className="min-h-11">
            <Link to="/app/training/pitch"><ArrowLeft />Steps</Link>
          </Button>
          {next ? (
            canContinue ? (
              <Button asChild className="min-h-11"><Link to={`/app/training/pitch/${next.step_key}`}>Next<ArrowRight /></Link></Button>
            ) : (
              <Button className="min-h-11" disabled>Pass this step to continue</Button>
            )
          ) : null}
        </div>

        {isLast && passed && (
          <div className="mt-8 rounded-[var(--radius)] border border-success/40 bg-success/10 p-5 text-center">
            <CheckCircle2 className="mx-auto mb-3 h-8 w-8 text-success" />
            <p className="font-semibold text-foreground">Learn Your Pitch complete. Sales Manual and Videos are unlocked.</p>
            <Button asChild className="mt-4 min-h-11"><Link to="/app/training/summer-sales-manual">Open Sales Manual</Link></Button>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
