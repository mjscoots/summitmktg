import { Link } from 'react-router-dom';
import { UserPlus } from 'lucide-react';

/** Home card for people who can invite. Opens Hiring on the Onboard New Reps tab. */
export function OnboardTeamCard() {
  return (
    <section className="rounded-[var(--radius)] border [&.bg-card]:!border-[rgba(255,106,0,0.18)] bg-card p-5 shadow-[0_5px_16px_rgba(0,0,0,0.18)]">
      <h2 className="text-base font-semibold tracking-tight text-foreground">Onboard new rep</h2>
      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
        Here's your team onboarding link. This link puts reps on your team. Do not share it with anyone you do not intend to put on your team.
      </p>
      <div className="mt-4">
        <Link
          to="/app/hiring?tab=onboard"
          className="inline-flex min-h-11 items-center rounded-md px-4 text-sm font-medium text-white shadow-[0_4px_12px_rgba(255,106,0,0.20)] [background-image:linear-gradient(135deg,#FF8A33_0%,#FF6A00_52%,#E85D00_100%)]"
        >
          <UserPlus className="mr-2 h-4 w-4" />
          Get team onboarding link
        </Link>
      </div>
    </section>
  );
}
