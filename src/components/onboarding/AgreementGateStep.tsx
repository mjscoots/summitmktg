import type { CSSProperties } from 'react';

export const LOCKED_ONBOARDING_CLASS =
  'z-[120] border-white/10 bg-[#0F0F0F] text-white [&>button.absolute]:hidden';

/** Dark tokens scoped to the locked dialog, so shared pieces inside it match in any appearance setting. */
export const LOCKED_ONBOARDING_STYLE = {
  '--background': '0 0% 6%',
  '--foreground': '0 0% 100%',
  '--card': '0 0% 9%',
  '--card-foreground': '0 0% 100%',
  '--muted': '0 0% 14%',
  '--muted-foreground': '0 0% 65%',
  '--border': '0 0% 16%',
  '--input': '0 0% 20%',
  '--primary': '25 100% 50%',
  '--primary-foreground': '0 0% 4%',
  '--ring': '25 100% 50%',
} as CSSProperties;

const block = (event: { preventDefault: () => void }) => event.preventDefault();
export const LOCKED_ONBOARDING_HANDLERS = {
  onPointerDownOutside: block,
  onInteractOutside: block,
  onEscapeKeyDown: block,
};
