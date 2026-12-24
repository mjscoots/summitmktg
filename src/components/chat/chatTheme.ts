/**
 * The chat surfaces, in one place. Obsidian by default; the `[.light_&]`
 * halves hand the same element back to the theme tokens when the person has
 * chosen the Light appearance, so chat never turns unreadable there.
 */
export const CHAT = {
  canvas: 'bg-[#0A0A0A] [.light_&]:bg-background',
  text: 'text-white [.light_&]:text-foreground',
  textSoft: 'text-white/60 [.light_&]:text-muted-foreground',
  textMuted: 'text-white/45 [.light_&]:text-muted-foreground',
  hairline: 'border-white/[0.06] [.light_&]:border-border',
  border: 'border-white/[0.08] [.light_&]:border-border',
  divide: 'divide-white/[0.06] [.light_&]:divide-border',
  surface: 'bg-[#161619] [.light_&]:bg-card',
  rowHover: 'hover:bg-white/[0.04] [.light_&]:hover:bg-muted/50',
  rowActive: 'bg-white/[0.06] [.light_&]:bg-muted',
  iconButton:
    'text-white/60 hover:bg-white/[0.06] hover:text-white [.light_&]:text-muted-foreground [.light_&]:hover:bg-muted [.light_&]:hover:text-foreground',
} as const;
