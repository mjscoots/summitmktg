import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, ChevronLeft, Mountain } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { ShareMyLinkBar } from '@/components/recruiting/MyRefCodeCard';

interface TourStep {
  target: string; // CSS selector
  title: string;
  description: string;
  position: 'top' | 'bottom' | 'left' | 'right';
}

const TOUR_STEPS: TourStep[] = [
  {
    target: '[data-tour="home"]',
    title: 'Home',
    description: 'Your starting point: today\'s events, your leads, and announcements.',
    position: 'right',
  },
  {
    target: '[data-tour="recruits"]',
    title: 'Recruits',
    description: 'Claim leads off the board and work them here. Four at a time.',
    position: 'right',
  },
  {
    target: '[data-tour="training"]',
    title: 'Training',
    description: 'Work through your lessons. Progress is tracked automatically.',
    position: 'right',
  },
  {
    target: '[data-tour="chat"]',
    title: 'Chat',
    description: 'Team chat. Ask questions here and keep up with the group.',
    position: 'right',
  },
  {
    target: '',
    title: 'Training videos',
    description: 'Every training video lives here. Start with the first one.',
    position: 'right',
  },
  {
    target: '',
    title: 'Your lead link',
    description: 'Share this link. Anyone who applies from it comes straight to you.',
    position: 'right',
  },
];

export function GuidedTour({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0);
  const card = useRef<HTMLDivElement>(null);
  const [tooltipStyle, setTooltipStyle] = useState<React.CSSProperties>();

  const positionTooltip = useCallback(() => {
    const currentStep = TOUR_STEPS[step];
    const el = currentStep?.target ? document.querySelector<HTMLElement>(currentStep.target) : null;
    const rect = el?.getBoundingClientRect();
    const width = card.current?.offsetWidth ?? Math.min(384, window.innerWidth - 32);
    const height = card.current?.offsetHeight ?? 300;
    if (!rect || rect.width === 0 || rect.height === 0 || rect.top < 0 || rect.bottom > window.innerHeight || rect.left < 0 || rect.right + 12 + width > window.innerWidth - 16) {
      setTooltipStyle(undefined);
      return;
    }
    setTooltipStyle({
      left: rect.right + 12,
      top: Math.max(16, Math.min(rect.top + rect.height / 2 - height / 2, window.innerHeight - height - 16)),
      transform: 'none',
    });
  }, [step]);

  useEffect(() => {
    positionTooltip();
    const frame = requestAnimationFrame(positionTooltip);
    window.addEventListener('resize', positionTooltip);
    window.addEventListener('scroll', positionTooltip, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', positionTooltip);
      window.removeEventListener('scroll', positionTooltip, true);
    };
  }, [positionTooltip]);

  useEffect(() => {
    const currentStep = TOUR_STEPS[step];
    const el = currentStep?.target ? document.querySelector<HTMLElement>(currentStep.target) : null;
    if (!el) return;
    const classes = ['ring-4', 'ring-primary/50'];
    const added = classes.filter(name => !el.classList.contains(name));
    el.classList.add(...added);
    return () => {
      el.classList.remove(...added);
    };
  }, [step]);

  const next = () => {
    if (step < TOUR_STEPS.length - 1) {
      setStep(s => s + 1);
    } else {
      onDone();
    }
  };

  const prev = () => {
    if (step > 0) setStep(s => s - 1);
  };

  const currentStep = TOUR_STEPS[step];
  if (!currentStep) return null;

  return (
    <Dialog open onOpenChange={open => { if (!open) onDone(); }}>
      <DialogContent
        ref={card}
        style={tooltipStyle}
        className="w-[calc(100%-2rem)] max-w-sm max-h-[90dvh] overflow-y-auto rounded-lg bg-card p-5"
      >
        <div className="flex items-center justify-between pr-6">
          <div className="flex items-center gap-2">
            <Mountain className="w-4 h-4 text-primary" />
            <span className="text-xs font-bold text-primary tracking-wide uppercase">
              Step {step + 1} of {TOUR_STEPS.length}
            </span>
          </div>
        </div>

        <DialogTitle>{currentStep.title}</DialogTitle>
        <DialogDescription className="leading-relaxed">
          {currentStep.description}
        </DialogDescription>
        {currentStep.title === 'Training videos' && <Button asChild variant="outline" className="min-h-11"><Link to="/app/training/videos" onClick={onDone}>Open training videos</Link></Button>}
        {currentStep.title === 'Your lead link' && <ShareMyLinkBar />}

        {/* Progress dots */}
        <div className="flex items-center gap-1.5 mb-3">
          {TOUR_STEPS.map((_, i) => (
            <div
              key={i}
              className={cn(
                'h-1.5 rounded-full transition-all duration-300',
                i === step ? 'w-5 bg-primary' : i < step ? 'w-1.5 bg-primary/40' : 'w-1.5 bg-muted'
              )}
            />
          ))}
        </div>

        <div className="flex items-center justify-between">
          <Button
            variant="ghost"
            size="sm"
            onClick={prev}
            disabled={step === 0}
            className="text-xs gap-1 min-h-11 px-2"
          >
            <ChevronLeft className="w-3 h-3" />
            Back
          </Button>
          <Button variant="ghost" size="sm" className="min-h-11" onClick={onDone}>Skip</Button>
          <Button
            size="sm"
            onClick={next}
            className="text-xs gap-1 min-h-11 px-3 font-bold"
          >
            {step === TOUR_STEPS.length - 1 ? "Done" : 'Next'}
            {step < TOUR_STEPS.length - 1 && <ChevronRight className="w-3 h-3" />}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
