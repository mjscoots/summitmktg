import { Link } from 'react-router-dom';
import { ArrowRight, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** The one video the owner is pointing everyone at right now. Change these four values to swap it. */
const NEW_VIDEO = {
  headline: 'New PATP live: Seth Full Pitch Training',
  description: '14:43 full pitch walkthrough through the close.',
  to: '/app/training/videos/136d75f4-c05f-4026-9407-3300cf1b6a36',
  button: 'Take me there',
};

export function NewVideoBanner() {
  return (
    <section
      aria-label="New video"
      className="flex flex-col gap-4 rounded-[var(--radius)] border border-primary/40 bg-card p-5 shadow-[0_5px_16px_rgba(0,0,0,0.18)] sm:flex-row sm:items-center"
    >
      <span className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius)] bg-primary/15 text-primary sm:flex">
        <Play className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <span className="inline-flex rounded-full bg-primary px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary-foreground">New video</span>
        <h2 className="mt-2 text-lg font-semibold leading-snug text-foreground">{NEW_VIDEO.headline}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{NEW_VIDEO.description}</p>
      </div>
      <Button asChild className="min-h-11 w-full shrink-0 sm:w-auto">
        <Link to={NEW_VIDEO.to}>{NEW_VIDEO.button}<ArrowRight /></Link>
      </Button>
    </section>
  );
}
