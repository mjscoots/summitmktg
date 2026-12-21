import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  PITCH_FORK_ANSWERS,
  PITCH_FORK_QUESTION,
  PITCH_PATH_STYLES,
  firstSpokenLine,
  type ChapterStep,
  type PitchPath,
} from '@/lib/pitchChapters';
import { cn } from '@/lib/utils';

type ForkStep = ChapterStep & { script_md?: string | null };

const PATHS: PitchPath[] = ['fresh', 'switchover'];

/**
 * The fork after the Intro: one question, two answers. It is not a section and has
 * no video check. The rep's lines come word for word from the existing thesis lessons.
 */
export function PitchForkPanel({ steps, onContinue }: { steps: ForkStep[]; onContinue?: () => void }) {
  return (
    <div className="space-y-4" data-pitch-fork>
      <p className="rounded-xl border border-[#FF6A00]/40 bg-[#FF6A00]/10 px-3 py-3 text-center text-base font-semibold leading-snug text-foreground">
        "{PITCH_FORK_QUESTION}"
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {PATHS.map((path) => {
          const fork = PITCH_FORK_ANSWERS[path];
          const style = PITCH_PATH_STYLES[path];
          const line = firstSpokenLine(steps.find((step) => step.step_key === fork.stepKey)?.script_md, fork.fallback);
          return (
            <div key={path} className={cn('min-w-0 rounded-xl border p-3', style.node)} data-fork-path={path}>
              <p className="text-xs text-muted-foreground">They say</p>
              <p className="break-words text-sm font-semibold leading-snug text-foreground">{fork.answer}</p>
              <p className={cn('mt-2 flex items-center gap-1 text-xs font-bold uppercase tracking-wide', style.text)}>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden />{style.shortLabel}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">You say</p>
              <p className="break-words text-sm leading-snug text-foreground">{line}</p>
            </div>
          );
        })}
      </div>
      <p className="text-center text-sm font-medium text-foreground">Both paths end at the same price sheet.</p>
      <p className="text-center text-sm text-muted-foreground">We start with Not yet.</p>
      <Button asChild className="min-h-11 w-full [background-image:linear-gradient(135deg,#FF8A33_0%,#FF6A00_52%,#E85D00_100%)] text-white hover:opacity-95">
        <Link to={`/app/training/pitch/${PITCH_FORK_ANSWERS.fresh.stepKey}`} onClick={() => onContinue?.()}>
          Continue to DIY / Fresh<ArrowRight />
        </Link>
      </Button>
    </div>
  );
}

export function PitchForkModal({ open, onOpenChange, steps }: { open: boolean; onOpenChange: (open: boolean) => void; steps: ForkStep[] }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] w-[calc(100vw-1.5rem)] max-w-lg overflow-y-auto rounded-2xl border-white/10 bg-[#15151e] p-4 text-white sm:p-6">
        <DialogHeader className="text-left">
          <DialogTitle>The fork</DialogTitle>
          <DialogDescription className="text-white/60">The Intro ends on one question. Their answer picks your path.</DialogDescription>
        </DialogHeader>
        <PitchForkPanel steps={steps} onContinue={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
