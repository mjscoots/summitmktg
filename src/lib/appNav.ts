import {
  Home,
  GraduationCap,
  MessageCircle,
  DollarSign,
  CalendarClock,
  Trophy,
  Users,
  PhoneCall,
  FileText,
  Video,
  Shield,
  User,
  Wifi,
  ClipboardList,
  MoreHorizontal,
  BookOpen,
  Link2,
  Sparkles,
  Wrench,
  Palette,
  Bell,
  Gift,
  Lock,
  Network,

  type LucideIcon,
} from 'lucide-react';
import { tierOf, type Tier } from '@/lib/tiers';

export interface NavDest {
  key: string;
  label: string;
  path: string;
  icon: LucideIcon;
  /** One plain sentence: what the person does on this screen. */
  purpose?: string;
  /** Minimum tier that can see this destination. */
  minTier?: Tier;
  /** Shown with a quiet "Coming soon" badge. */
  comingSoon?: boolean;
}


const TIER_ORDER: Tier[] = ['sales', 'manager', 'admin', 'owner'];

function allowed(dest: NavDest, tier: Tier): boolean {
  if (!dest.minTier) return true;
  return TIER_ORDER.indexOf(tier) >= TIER_ORDER.indexOf(dest.minTier);
}

/**
 * The one phone bar for every workspace: the main places the day runs
 * through, plus More for everything else.
 */
export const PHONE_BAR: NavDest[] = [
  { key: 'home', label: 'Home', path: '/app', icon: Home },
  { key: 'training', label: 'Learn', path: '/app/training', icon: GraduationCap },
  { key: 'chat', label: 'Chat', path: '/app/chat', icon: MessageCircle },
  { key: 'leaderboard', label: 'Leaderboard', path: '/app/leaderboard', icon: Trophy },
  // My money is hidden for now (Dec 4 2026); it comes back later for projections.
  { key: 'more', label: 'More', path: '/app/more', icon: MoreHorizontal },
];

/** Dec 16: Events and Ask left the phone bar and open the More page instead. Dec 22: Team joins them for non-first-years. */
const MORE_TOP: NavDest[] = [
  { key: 'events', label: 'Events', path: '/app/events', icon: CalendarClock },
  { key: 'ask', label: 'Ask', path: '/app/ask', icon: Sparkles },
];
const MORE_TEAM: NavDest = { key: 'team', label: 'Team', path: '/app/team', icon: Users };

/** Managers and up, plus returning reps (veterans). First-year reps never. */
export function canOpenManage(role: string | null | undefined, experience?: string | null): boolean {
  return tierOf(role) !== 'sales' || experience === 'veteran';
}

/** The phone bottom bar: the same five tabs, in the same order, for every role. */
export function phoneBar(_vertical?: string | null, _role?: string | null, _experience?: string | null): NavDest[] {
  return PHONE_BAR;
}

/** The first rows on the More page: Events and Ask for everyone, Team for people who can open Manage. */
export function moreTopRows(role?: string | null, experience?: string | null): NavDest[] {
  return canOpenManage(role, experience) ? [...MORE_TOP, MORE_TEAM] : MORE_TOP;
}



/** Everything else a rep can reach. One definition, used by the phone sheet and the sidebar. */
export const DESTINATIONS: NavDest[] = [
  { key: 'events', label: 'Events', path: '/app/events', icon: CalendarClock },
  { key: 'leaderboard', label: 'Leaderboard', path: '/app/leaderboard', icon: Trophy },
  { key: 'leads', label: 'Leads', path: '/app/leads', icon: PhoneCall, minTier: 'manager' },
  { key: 'team', label: 'Team', path: '/app/team', icon: Users, minTier: 'manager' },
  { key: 'profile', label: 'Profile', path: '/app/profile', icon: User },
];

/** Desktop sidebar main group: the same five plus Schedule and Leaderboard. */
export const DESKTOP_MAIN_KEYS = ['home', 'learn', 'ask', 'chat', 'events', 'leaderboard'];

export const DESKTOP_MAIN: NavDest[] = [
  { key: 'home', label: 'Home', path: '/app', icon: Home },
  { key: 'learn', label: 'Learn', path: '/app/training', icon: GraduationCap },
  { key: 'ask', label: 'Ask Trinity', path: '/app/ask', icon: Sparkles },
  { key: 'chat', label: 'Chat', path: '/app/chat', icon: MessageCircle },
  { key: 'events', label: 'Events', path: '/app/events', icon: CalendarClock },
  { key: 'leaderboard', label: 'Leaderboard', path: '/app/leaderboard', icon: Trophy },
];

export const MANAGE_KEYS = ['leads'];

/** Every destination a workspace can offer, keyed for the filters below. */
const ALL: Record<string, NavDest> = {
  tree: { key: 'tree', label: 'My tree', path: '/app/tree', icon: Network, minTier: 'manager' },
  home: { key: 'home', label: 'Home', path: '/app', icon: Home },
  learn: { key: 'learn', label: 'Learn', path: '/app/training', icon: GraduationCap },
  manage: { key: 'manage', label: 'Manage', path: '/app/manage', icon: Wrench },
  chat: { key: 'chat', label: 'Chat', path: '/app/chat', icon: MessageCircle },
  money: { key: 'money', label: 'My money', path: '/app/money', icon: DollarSign },
  events: { key: 'events', label: 'Events', path: '/app/events', icon: CalendarClock },
  schedule: { key: 'schedule', label: 'Events', path: '/app/events', icon: CalendarClock },
  blitzes: { key: 'blitzes', label: 'Blitzes', path: '/app/events', icon: CalendarClock },
  leaderboard: {
    key: 'leaderboard',
    label: 'Leaderboard',
    path: '/app/leaderboard',
    icon: Trophy,
    purpose: 'See where you rank this week against everyone else.',
  },
  rewards: { key: 'rewards', label: 'Rewards', path: '/app/rewards', icon: Gift },
  board: { key: 'board', label: 'Board', path: '/app/leaderboard', icon: Trophy, purpose: 'See where you rank this week against everyone else.' },
  season: { key: 'season', label: 'Season', path: '/app/season', icon: Trophy },
  installs: {
    key: 'installs',
    label: 'Installs',
    path: '/app/installs',
    icon: Wifi,
    purpose: 'Report how many you got in today and check the week.',
  },
  stacks: {
    key: 'stacks',
    label: 'Stacks',
    path: '/app/stacks',
    icon: DollarSign,
    minTier: 'manager',
    purpose: 'Set what each rep earns per install.',
  },
  pipeline: {
    key: 'pipeline',
    label: 'Pipeline',
    path: '/app/pipeline',
    icon: ClipboardList,
    purpose: 'Move your policies from first call to paid.',
  },
  team: {
    key: 'team',
    label: 'Team',
    path: '/app/team',
    icon: Users,
    purpose: 'Your roster, the structure under you, and the war room.',
  },
  repPipeline: {
    key: 'repPipeline',
    label: 'New Rep Pipeline',
    path: '/app/rep-pipeline',
    icon: ClipboardList,
    minTier: 'manager',
  },
  week: { key: 'week', label: 'My week', path: '/app/week', icon: CalendarClock, minTier: 'manager' },
  leads: {
    key: 'leads',
    label: 'Leads',
    path: '/app/leads',
    icon: PhoneCall,
    minTier: 'manager',
    comingSoon: true,
    purpose: 'Call the people who asked about a job.',
  },
  forms: {
    key: 'forms',
    label: 'Forms & 1:1s',
    path: '/app/forms',
    icon: FileText,
    purpose: 'Interviews and weekly one on ones.',
  },
  weekly1on1s: {
    key: 'weekly1on1s',
    label: 'Weekly 1-on-1 Forms',
    path: '/app/forms?section=weekly-1on1s',
    icon: ClipboardList,
    purpose: 'The rookie and manager weekly check-ins.',
  },
  approvals: {
    key: 'approvals',
    label: 'Pitch videos',
    path: '/app/pitch-approvals',
    icon: Video,
    minTier: 'manager',
    purpose: 'Watch recorded pitch videos.',
  },
  admin: {
    key: 'admin',
    label: 'Admin',
    path: '/admin/requests',
    icon: Shield,
    minTier: 'admin',
    purpose: 'Decisions waiting on you, plus people, money and content.',
  },
  profile: {
    key: 'profile',
    label: 'Profile',
    path: '/app/profile',
    icon: User,
    purpose: 'Your photo, your details and your badges.',
  },
  settings: {
    key: 'settings',
    label: 'Settings',
    path: '/app/settings',
    icon: Wrench,
    purpose: 'How the app looks, what it tells you, and your password.',
  },
  chatLook: { key: 'chatLook', label: 'Chat look', path: '/app/chat-look', icon: Palette },
  appearance: { key: 'appearance', label: 'Appearance', path: '/app/appearance', icon: Palette },
  notificationSettings: {
    key: 'notificationSettings',
    label: 'Notifications',
    path: '/app/notifications',
    icon: Bell,
  },
  account: { key: 'account', label: 'Account', path: '/app/account', icon: Lock },
  scripts: { key: 'scripts', label: 'Scripts', path: '/app/scripts', icon: BookOpen },
  resources: { key: 'resources', label: 'Resources', path: '/app/links', icon: Link2 },
  ask: { key: 'ask', label: 'Ask Trinity', path: '/app/ask', icon: Sparkles },
  doors: {
    key: 'doors',
    label: 'Doors mode',
    path: '/app/doors',
    icon: Home,
    purpose: 'Run a door on your phone, knock by knock.',
  },
  missions: { key: 'missions', label: 'To do', path: '/app/missions', icon: ClipboardList },
  recruits: {
    key: 'recruits',
    label: 'Recruits',
    path: '/app/recruits',
    icon: Users,
    minTier: 'manager',
    purpose: 'Track everyone you are trying to sign, stage by stage.',
  },
  industries: {
    key: 'industries',
    label: 'Industries',
    path: '/app/industries',
    icon: Wrench,
    purpose: 'See Pest, Fiber and Life, and ask to join another one.',
  },
  estimate: { key: 'estimate', label: 'Estimate earnings', path: '/app/estimate-earnings', icon: DollarSign },
  alumni: { key: 'alumni', label: 'Alumni', path: '/app/alumni', icon: Users },
  today: { key: 'today', label: 'Today', path: '/app/day', icon: CalendarClock, minTier: 'manager' },
  prep: { key: 'prep', label: 'One on one prep', path: '/app/one-on-ones/prep', icon: FileText, minTier: 'manager' },
  sweep: { key: 'sweep', label: 'Roster sweep', path: '/app/roster/sweep', icon: ClipboardList, minTier: 'manager' },
  warroom: { key: 'warroom', label: 'War room', path: '/app/war-room', icon: Shield, minTier: 'manager' },
  logistics: { key: 'logistics', label: 'Rep logistics', path: '/app/logistics', icon: ClipboardList, minTier: 'manager' },
  command: { key: 'command', label: 'Command center', path: '/command', icon: Shield, minTier: 'admin' },

  videos: { key: 'videos', label: 'Videos', path: '/app/training/videos', icon: Video, purpose: 'Watch the training videos by topic.' },
  interviews: {
    key: 'interviews',
    label: 'Interviews',
    path: '/app/forms?section=interviews',
    icon: FileText,
    purpose: 'Interview 1, 2 and 3 forms.',
  },
  // Dec 16: hidden, these videos live in the main Videos library.
  // managerVideos: {
  //   key: 'managerVideos',
  //   label: 'Manager videos',
  //   path: '/app/training/manager-videos',
  //   icon: Video,
  //   minTier: 'manager',
  // },
  managerMeeting: {
    key: 'managerMeeting',
    label: 'Manager meeting',
    path: '/app/manager-meeting',
    icon: CalendarClock,
    minTier: 'manager',
  },
};

export interface NavGroup {
  title: string;
  items: NavDest[];
}

/**
 * The More screen: three groups, no more. Your work is what this workspace
 * gives this person, Manage is what a manager runs, Account is themselves.
 * Anything opened less than once a week lives inside one of those screens
 * instead of taking a row of its own:
 *   Season and To do -> Home
 *   Today -> Home, the Today card
 *   One on one prep, Manager meeting -> Forms tabs
 *   Roster sweep, War room -> Team
 *   Rep logistics, Estimate earnings -> Resources
 *   Manager videos, Scripts, Video library, Ask Trinity -> Training
 *   Command center -> Settings
 *   Appearance, Notifications, Account -> Settings
 */
export function moreGroups(
  vertical: string | null | undefined,
  role: string | null | undefined,
  experience?: string | null
): NavGroup[] {
  const tier = tierOf(role);
  const w = ws(vertical);

  // Screens that are empty by construction for a workspace never appear in it.
  const workspaceKeys =
    w === 'fiber'
      ? ['leaderboard', 'rewards', 'installs', 'stacks']
      : w === 'life'
        ? ['pipeline', 'leaderboard', 'rewards']
        : ['leaderboard', 'rewards', 'doors'];

  const teamKeys = canOpenManage(role, experience) ? ['team'] : [];

  const groups: NavGroup[] = [
    { title: 'Your work', items: [...new Set([...MAIN_KEYS[w], ...workspaceKeys, ...teamKeys])].map((k) => ALL[k]) },
    { title: 'Manage', items: manageFor(vertical, role, experience) },
    { title: 'Account', items: ['profile', 'settings'].map((k) => ALL[k]) },
  ];


  return groups
    .map((g) => ({ title: g.title, items: g.items.filter((d) => d && allowed(d, tier)) }))
    .filter((g) => g.items.length > 0);
}


type Workspace = 'pest' | 'fiber' | 'life';

function ws(vertical: string | null | undefined): Workspace {
  const v = (vertical || 'Pest').toLowerCase();
  return v === 'fiber' || v === 'life' ? (v as Workspace) : 'pest';
}

/** The main group per workspace: every surface shows the same set. */
const MAIN_KEYS: Record<Workspace, string[]> = {
  pest: ['home', 'learn', 'ask', 'chat', 'events', 'leaderboard', 'rewards'],
  // Fiber Learn only appears once the Fiber training has published content.
  fiber: ['home', 'ask', 'chat', 'events', 'board', 'rewards'],
  life: ['home', 'pipeline', 'chat', 'learn', 'ask', 'events', 'rewards'],
};

/**
 * The Manage dropdown per workspace (Dec 22 2026). Team is its own item beside it.
 * New Rep Pipeline and Pitch videos are out of every menu; their pages stay in the app.
 */
const WS_MANAGE_KEYS: Record<Workspace, string[]> = {
  pest: ['interviews', 'weekly1on1s', 'forms', 'leads'],
  fiber: ['interviews', 'weekly1on1s', 'forms', 'leads'],
  life: ['interviews', 'weekly1on1s', 'forms'],
};

export function desktopMain(vertical: string | null | undefined, role?: string | null, experience?: string | null): NavDest[] {
  const items = MAIN_KEYS[ws(vertical)].map((k) => ALL[k]);
  return canOpenManage(role, experience) ? [...items, ALL.team] : items;
}

/** What the Manage dropdown holds: nothing for a first-year rep, Leads for managers and up only. */
export function manageFor(
  vertical: string | null | undefined,
  role: string | null | undefined,
  experience?: string | null
): NavDest[] {
  if (!canOpenManage(role, experience)) return [];
  const tier = tierOf(role);
  return WS_MANAGE_KEYS[ws(vertical)].map((k) => ALL[k]).filter((d) => allowed(d, tier));
}

/**
 * Every destination for a workspace and role, in one order:
 * the main group, then Manage, then Admin and Profile.
 */
export function destinations(
  vertical: string | null | undefined,
  role: string | null | undefined,
  experience?: string | null
): NavDest[] {
  const tier = tierOf(role);
  const tail = [ALL.profile].filter((d) => allowed(d, tier));
  return [...desktopMain(vertical, role, experience), ...manageFor(vertical, role, experience), ...tail];
}

export function manageDestinations(role: string | null | undefined): NavDest[] {
  const tier = tierOf(role);
  return DESTINATIONS.filter((d) => MANAGE_KEYS.includes(d.key) && allowed(d, tier));
}

/**
 * The phone drawer list, in the owner's order: the main destinations first,
 * then Manage, then Admin and Profile.
 */
export function drawerDestinations(
  role: string | null | undefined,
  vertical?: string | null
): NavDest[] {
  return destinations(vertical, role);
}

/** The "Go to" list in the phone sheet, in the owner's order. */
export function sheetDestinations(
  role: string | null | undefined,
  vertical?: string | null
): NavDest[] {
  return destinations(vertical, role);
}


export function canSeeAdmin(role: string | null | undefined): boolean {
  const tier = tierOf(role);
  return tier === 'admin' || tier === 'owner';
}
