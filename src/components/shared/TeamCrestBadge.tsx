import { useState } from 'react';
import { Compass, Mountain, Shield, Waves, Zap, type LucideIcon } from 'lucide-react';
import type { TeamIconKey, TeamTheme } from '@/lib/teamThemes';
import { cn } from '@/lib/utils';

const ICONS: Record<TeamIconKey, LucideIcon> = { shield: Shield, zap: Zap, compass: Compass, waves: Waves, mountain: Mountain };

const SIZES = {
  xs: { box: 'h-5 gap-1 px-1.5 text-[10px]', icon: 'h-3 w-3', logo: '-ml-1 h-4 w-4' },
  sm: { box: 'h-6 gap-1.5 px-2 text-[11px]', icon: 'h-3.5 w-3.5', logo: '-ml-1.5 h-5 w-5' },
  md: { box: 'h-8 gap-2 px-2.5 text-[13px]', icon: 'h-4 w-4', logo: '-ml-2 h-7 w-7' },
};

interface TeamCrestBadgeProps {
  theme: TeamTheme;
  /** The team's own picture; the crest icon shows when it is missing or fails to load. */
  logoUrl?: string | null;
  size?: keyof typeof SIZES;
  className?: string;
  /** Extra classes for the name, for example to hide it on narrow screens. */
  labelClassName?: string;
}

export function TeamCrestBadge({ theme, logoUrl, size = 'sm', className, labelClassName }: TeamCrestBadgeProps) {
  const [failedLogo, setFailedLogo] = useState<string | null>(null);
  const Icon = ICONS[theme.icon];
  const dims = SIZES[size];
  const showLogo = Boolean(logoUrl) && failedLogo !== logoUrl;

  return (
    <span
      title={theme.label}
      data-team={theme.key}
      className={cn('inline-flex min-w-0 max-w-full shrink items-center rounded-full border font-semibold leading-none', dims.box, className)}
      style={{ color: theme.accent, borderColor: theme.border, backgroundColor: theme.surface }}
    >
      {showLogo ? (
        <img src={logoUrl!} alt="" loading="lazy" decoding="async" onError={() => setFailedLogo(logoUrl!)} className={cn('shrink-0 rounded-full object-cover', dims.logo)} />
      ) : (
        <Icon className={cn('shrink-0', dims.icon)} strokeWidth={2.25} aria-hidden="true" />
      )}
      <span className={cn('min-w-0 truncate', labelClassName)}>{theme.label}</span>
    </span>
  );
}
