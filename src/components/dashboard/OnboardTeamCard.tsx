import { InviteDialog } from '@/components/invites/InviteDialog';

/** Home card for people who can invite. Opens the existing single use invite flow. */
export function OnboardTeamCard() {
  return (
    <section className="rounded-[var(--radius)] border border-border bg-card p-5">
      <h2 className="text-base font-semibold tracking-tight text-foreground">Onboard new rep</h2>
      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
        Here's your team onboarding link. This link puts reps on your team. Do not share it with anyone you do not intend to put on your team.
      </p>
      <div className="mt-4">
        <InviteDialog triggerLabel="Get team onboarding link" triggerVariant="default" />
      </div>
    </section>
  );
}
