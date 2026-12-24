/**
 * Team look, in one place. To change a team's colors, crest or name, edit its line in TEAM_THEMES.
 * Teams are matched by their exact teams.id first, then by slug, then by name.
 */
export type TeamIconKey = 'shield' | 'zap' | 'compass' | 'waves' | 'mountain';

interface TeamThemeConfig {
  id: string;
  slug: string;
  /** Other names this team is known by, for boards that only carry a team name. */
  aliases?: string[];
  shortLabel: string;
  /** When set, the team's own name shows, and shortLabel only replaces these placeholder names. */
  placeholderNames?: string[];
  accent: string;
  secondary: string;
  icon: TeamIconKey;
}

export interface TeamTheme {
  /** Slug of the matched team, or 'summit' for the fallback. */
  key: string;
  label: string;
  accent: string;
  secondary: string;
  border: string;
  surface: string;
  bannerGradient: string;
  icon: TeamIconKey;
  isDefault: boolean;
}

export const TEAM_THEMES: TeamThemeConfig[] = [
  { id: 'e3a80a20-eb7c-418b-8245-574386cf8d88', slug: 'legion', shortLabel: 'Legion', accent: '#EF4444', secondary: '#F59E0B', icon: 'shield' },
  { id: '1bf767e3-973b-4627-bed5-25754f191aa2', slug: 'minions', shortLabel: 'Minions', accent: '#FACC15', secondary: '#3B82F6', icon: 'zap' },
  { id: '2319c15f-5948-4084-a629-76f2287a51ba', slug: 'paper-route', shortLabel: 'Paper Route', accent: '#10B981', secondary: '#34D399', icon: 'compass' },
  { id: '842752b6-3b83-4804-9420-5b581eed6186', slug: 'the-jellies', aliases: ['jellies'], shortLabel: 'The Jellies', accent: '#06B6D4', secondary: '#8B5CF6', icon: 'waves' },
  { id: '908798f9-81d4-46fb-91c7-6cd0d307785e', slug: 'sals-team', aliases: ['no-team-name', 'sal'], shortLabel: "Sal's Team", placeholderNames: ['No Team Name'], accent: '#F97316', secondary: '#94A3B8', icon: 'mountain' },
];

/** Unassigned reps and teams without a line above. */
export const DEFAULT_TEAM_THEME = { key: 'summit', label: 'Summit', accent: '#FF6A00', secondary: '#F59E0B', icon: 'mountain' as TeamIconKey };

const normalize = (value: string | null | undefined) => (value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

function rgba(hex: string, alpha: number) {
  const value = hex.replace('#', '');
  const channel = (start: number) => parseInt(value.slice(start, start + 2), 16);
  return `rgba(${channel(0)}, ${channel(2)}, ${channel(4)}, ${alpha})`;
}

/** A dark tint that fades out, so it sits on any card without hiding its text. */
function banner(accent: string, secondary: string) {
  return `linear-gradient(135deg, ${rgba(accent, 0.2)} 0%, ${rgba(secondary, 0.08)} 46%, rgba(0, 0, 0, 0) 78%)`;
}

function findConfig(id?: string | null, name?: string | null, slug?: string | null) {
  if (id) {
    const byId = TEAM_THEMES.find((team) => team.id === id);
    if (byId) return byId;
  }
  const keys = [normalize(slug), normalize(name)].filter(Boolean);
  if (!keys.length) return undefined;
  return TEAM_THEMES.find((team) =>
    [team.slug, team.shortLabel, ...(team.aliases ?? []), ...(team.placeholderNames ?? [])].some((candidate) => keys.includes(normalize(candidate))),
  );
}

export function getTeamTheme(team?: { id?: string | null; name?: string | null; slug?: string | null } | null): TeamTheme {
  const name = team?.name?.trim() || '';
  const config = findConfig(team?.id, name, team?.slug);
  const look = config ?? DEFAULT_TEAM_THEME;
  let label = name || DEFAULT_TEAM_THEME.label;
  if (config) {
    const placeholder = config.placeholderNames?.some((candidate) => normalize(candidate) === normalize(name));
    label = config.placeholderNames && name && !placeholder ? name : config.shortLabel;
  }
  return {
    key: config?.slug ?? DEFAULT_TEAM_THEME.key,
    label,
    accent: look.accent,
    secondary: look.secondary,
    border: rgba(look.accent, 0.45),
    surface: rgba(look.accent, 0.12),
    bannerGradient: banner(look.accent, look.secondary),
    icon: look.icon,
    isDefault: !config,
  };
}
