import { Link } from 'react-router-dom';
import { ArrowRight, Megaphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { useNextTrainingStep } from '@/hooks/useNextTrainingStep';
import { canOpenManage } from '@/lib/appNav';

/** The one video the owner is pointing everyone at right now. Change these four values to swap it. */
const NEW_VIDEO = {
  headline: 'New PATP live: Seth Full Pitch Training',
  description: '14:43 full pitch walkthrough through the close.',
  to: '/app/training/videos/136d75f4-c05f-4026-9407-3300cf1b6a36',
  button: 'Take me there',
};

const INTERVIEW_FORMS = {
  headline: 'Interview form videos completed',
  to: '/app/hiring?tab=interviews',
  button: 'Take me there',
};

function Announcement({ tag, headline, description, to, button }: { tag: string; headline: string; description?: string; to: string; button: string }) {
  return (
    <section
      aria-label="Announcement"
      data-announcement={tag}
      className="flex flex-col gap-4 rounded-[var(--radius)] border border-primary/40 bg-card p-5 shadow-[0_5px_16px_rgba(0,0,0,0.18)] sm:flex-row sm:items-center"
    >
      <span className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius)] bg-primary/15 text-primary sm:flex">
        <Megaphone className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <span className="inline-flex rounded-full bg-primary px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary-foreground">Announcement</span>
        <h2 className="mt-2 text-lg font-semibold leading-snug text-foreground">{headline}</h2>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      <Button asChild className="min-h-11 w-full shrink-0 sm:w-auto">
        <Link to={to}>{button}<ArrowRight /></Link>
      </Button>
    </section>
  );
}

/**
 * Dec 30 2026 (Mathew): the Seth Full Pitch Training banner is a short announcement for managers.
 * A first-year rep sees it only after finishing pitch training. Managers also see
 * "Interview form videos completed" with a link to the interview forms.
 */
export function NewVideoBanner() {
  const { role, profile } = useAuth();
  const manager = canOpenManage(role, profile?.experience);
  const next = useNextTrainingStep();
  const finishedTraining = Boolean(next.pitch.complete);
  const showVideo = manager || finishedTraining;
  if (!showVideo && !manager) return null;
  return (
    <>
      {showVideo && (
        <Announcement tag="seth-full-pitch" headline={NEW_VIDEO.headline} description={NEW_VIDEO.description} to={NEW_VIDEO.to} button={NEW_VIDEO.button} />
      )}
      {manager && (
        <Announcement tag="interview-forms" headline={INTERVIEW_FORMS.headline} to={INTERVIEW_FORMS.to} button={INTERVIEW_FORMS.button} />
      )}
    </>
  );
}
