import {
  Home,
  GraduationCap,
  MessageCircle,
  DollarSign,
  CalendarClock,
  Trophy,
  Users,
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
  ShieldCheck,
  UserPlus,

  type LucideIcon,
} from 'lucide-react';
import { tierOf, type Tier } from '@/lib/tiers';
import { isManagerOrAbove } from '@/lib/roles';

export interface NavDest {
  key: string;
  label: string;
  path: string;
  icon: LucideIcon;
  /** One plain sentence: what the person does on this screen. */
  purpose?: string;
  /** Minimum tier that can see this destination. */
  minTier?: Tier;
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

/** Dec 16: Events and Ask left the phone bar and open the More page instead. Dec 22: Team joins them for everyone. */
const MORE_TOP: NavDest[] = [
  { key: 'events', label: 'Events', path: '/app/events', icon: CalendarClock },
  { key: 'ask', label: 'Ask', path: '/app/ask', icon: Sparkles },
];
const MORE_TEAM: NavDest = { key: 'team', label: 'Members', path: '/app/team', icon: Users };

/** Managers and up, plus returning reps (veterans). First-year reps never. */
export function canOpenManage(role: string | null | undefined, experience?: string | null): boolean {
  return tierOf(role) !== 'sales' || experience === 'veteran';
}

/** The phone bottom bar: the same five tabs, in the same order, for every role. */
export function phoneBar(_vertical?: string | null, _role?: string | null, _experience?: string | null): NavDest[] {
  return PHONE_BAR;
}

/** The first rows on the More page: Events, Ask and Team for everyone (the team list is open to every member). */
export function moreTopRows(_role?: string | null, _experience?: string | null): NavDest[] {
  return [...MORE_TOP, MORE_TEAM];
}



/** Everything else a rep can reach. One definition, used by the phone sheet and the sidebar. */
export const DESTINATIONS: NavDest[] = [
  { key: 'events', label: 'Events', path: '/app/events', icon: CalendarClock },
  { key: 'leaderboard', label: 'Leaderboard', path: '/app/leaderboard', icon: Trophy },
  { key: 'team', label: 'Members', path: '/app/team', icon: Users, minTier: 'manager' },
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
    label: 'Members',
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
  // Dec 24: Doors mode is archived for the off-season. The page file stays; /app/doors opens Home.
  // doors: {
  //   key: 'doors',
  //   label: 'Doors mode',
  //   path: '/app/doors',
  //   icon: Home,
  //   purpose: 'Run a door on your phone, knock by knock.',
  // },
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
  // Dec 16: hidden, these videos live in the main Videos library.
  // managerVideos: {
  //   key: 'managerVideos',
  //   label: 'Manager videos',
  //   path: '/app/training/manager-videos',
  //   icon: Video,
  //   minTier: 'manager',
  // },
  hiring: {
    key: 'hiring',
    label: 'Hiring',
    path: '/app/hiring',
    icon: UserPlus,
    minTier: 'manager',
    purpose: 'Interview recruits and send onboarding links.',
  },
  ownerAccess: {
    key: 'ownerAccess',
    label: 'Owner Access',
    path: '/app/owner-access',
    icon: ShieldCheck,
    minTier: 'owner',
    purpose: 'Every signed contract, and who has not signed yet.',
  },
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
 * The More screen groups: Your work is what this workspace gives this person,
 * Account is themselves. Manage is one plain row after them (manageRow), never a group.
 * Anything opened less than once a week lives inside one of those screens
 * instead of taking a row of its own:
 *   Season and To do -> Home
 *   Today -> Home, the Today card
 *   Interviews, weekly 1-on-1s, one on one prep -> Manage
 *   Roster sweep, War room -> Team
 *   Rep logistics, Estimate earnings -> Resources
 *   Manager videos, Scripts, Video library, Ask Trinity -> Training
 *   Command center -> Settings
 *   Appearance, Notifications, Account -> Settings
 */
export function moreGroups(
  vertical: string | null | undefined,
  role: string | null | undefined,
  _experience?: string | null
): NavGroup[] {
  const tier = tierOf(role);
  const w = ws(vertical);

  // Screens that are empty by construction for a workspace never appear in it.
  const workspaceKeys =
    w === 'fiber'
      ? ['leaderboard', 'installs', 'stacks']
      : w === 'life'
        ? ['pipeline', 'leaderboard']
        : ['leaderboard'];

  const teamKeys = ['team'];

  const groups: NavGroup[] = [
    { title: 'Your work', items: [...new Set([...MAIN_KEYS[w], ...workspaceKeys, ...teamKeys])].map((k) => ALL[k]) },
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
  pest: ['home', 'learn', 'ask', 'chat', 'events', 'leaderboard'],
  // Fiber Learn only appears once the Fiber training has published content.
  fiber: ['home', 'ask', 'chat', 'events', 'board'],
  life: ['home', 'pipeline', 'chat', 'learn', 'ask', 'events'],
};

/**
 * Manage is one plain row that opens the Manage page (Dec 22 2026): no dropdown, no rows under it.
 * Interviews and weekly 1-on-1s are toggles on that page. Leads, New Rep Pipeline and Pitch videos
 * are in no menu; their pages stay in the app. First-year reps never get the row.
 */
export function manageRow(role: string | null | undefined, experience?: string | null): NavDest | null {
  return canOpenManage(role, experience) ? ALL.manage : null;
}

/** Hiring has the same audience as Manage: managers and up plus returning reps, never a first-year rep. */
export function hiringRow(role: string | null | undefined, experience?: string | null): NavDest | null {
  return canOpenManage(role, experience) ? ALL.hiring : null;
}

/** Owner Access is a row of its own for the owner only; its route refuses everyone else. */
export function ownerAccessRow(role: string | null | undefined): NavDest | null {
  return role === 'owner' ? ALL.ownerAccess : null;
}

export interface SidebarNav {
  /** Main places, then Manage for everyone who is not a first-year rep. */
  main: NavDest[];
  /** After the visual gap: Members. */
  afterGap: NavDest[];
  /** Account rows at the bottom: Profile and Settings. */
  account: NavDest[];
}

/**
 * Dec 30 2026 (Mathew): Home, Learn, Ask Trinity, Chat, Events, Leaderboard, Manage,
 * then a gap, then Members, then Profile and Settings at the bottom, then OWNER (owner only).
 * Rewards now lives inside Leaderboard. Hiring is reached from Manage.
 */
export function sidebarNav(vertical: string | null | undefined, role?: string | null, experience?: string | null): SidebarNav {
  const items = MAIN_KEYS[ws(vertical)].map((k) => ALL[k]);
  const manage = manageRow(role, experience);
  // Same audience as the /app/hiring route (ManageAccessGate).
  const hiring = isManagerOrAbove(role) || experience === 'veteran' ? ALL.hiring : null;
  return {
    main: [...items, ...(manage ? [manage] : []), ...(hiring ? [hiring] : [])],
    afterGap: [ALL.team],
    account: [ALL.profile, ALL.settings],
  };
}

/** The sidebar list as one flat array, in display order. */
export function desktopMain(vertical: string | null | undefined, role?: string | null, experience?: string | null): NavDest[] {
  const nav = sidebarNav(vertical, role, experience);
  return [...nav.main, ...nav.afterGap];
}

/**
 * Every destination for a workspace and role, in one order:
 * the main group, Members, then Profile.
 */
export function destinations(
  vertical: string | null | undefined,
  role: string | null | undefined,
  experience?: string | null
): NavDest[] {
  const tier = tierOf(role);
  const tail = [ALL.profile].filter((d) => allowed(d, tier));
  return [...desktopMain(vertical, role, experience), ...tail];
}

/** The phone drawer list, in the owner's order. */
export function drawerDestinations(
  role: string | null | undefined,
  vertical?: string | null,
  experience?: string | null
): NavDest[] {
  return destinations(vertical, role, experience);
}

/** The "Go to" list in the phone sheet, in the owner's order. */
export function sheetDestinations(
  role: string | null | undefined,
  vertical?: string | null,
  experience?: string | null
): NavDest[] {
  return destinations(vertical, role, experience);
}

/** The gold OWNER tab: the signed-in owner's real role only, never while previewing another role. */
export function ownerTabRow(realRole: string | null | undefined, isViewingAs?: boolean): NavDest | null {
  if (realRole !== 'owner' || isViewingAs) return null;
  return { key: 'owner', label: 'OWNER', path: '/app/owner', icon: ShieldCheck, purpose: 'Every owner view and tool in one place.' };
}

export function canSeeAdmin(role: string | null | undefined): boolean {
  const tier = tierOf(role);
  return tier === 'admin' || tier === 'owner';
}
