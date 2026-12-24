/**
 * The signed-in app's obsidian surfaces, in one place (owner's craft bar, Dec 24 2026).
 * The `[.light_&]` halves hand the same element back to the theme tokens for people on the Light appearance.
 */
export const OBSIDIAN = {
  page: 'bg-[#0A0A0A] [.light_&]:bg-background',
  card: 'rounded-2xl border border-white/[0.08] bg-[#111113] [.light_&]:border-border [.light_&]:bg-card',
  cardHover: 'transition-colors hover:border-white/[0.16] [.light_&]:hover:border-foreground/25',
  inset: 'border border-white/[0.06] bg-[#161619] [.light_&]:border-border [.light_&]:bg-muted/40',
  divide: 'divide-y divide-white/[0.06] [.light_&]:divide-border',
  hairline: 'border-white/[0.06] [.light_&]:border-border',
  track: 'bg-white/[0.08] [.light_&]:bg-muted',
  eyebrow: 'text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground',
  /** The one primary button: solid orange, no gradient or glow. */
  primary: 'bg-[#FF6A00] text-white hover:bg-[#FF7A1A] shadow-none [background-image:none]',
  pill: 'min-h-9 rounded-full border px-3 text-xs font-semibold transition-colors',
  pillOn: 'border-[#FF6A00]/40 bg-[#FF6A00]/10 text-[#FF6A00]',
  pillOff: 'border-white/[0.08] text-muted-foreground hover:border-white/[0.16] hover:text-foreground [.light_&]:border-border',
} as const;
