/**
 * Which menu tab a page belongs to, and which page is one level up from it.
 * The sidebar, the phone bar and the header Back all read these, so a child
 * page can never light a different tab on desktop than on the phone.
 */

/** True for the page itself and anything nested under it, never for a look-alike such as /app/chat-look. */
export const under = (pathname: string, base: string) => pathname === base || pathname.startsWith(`${base}/`);

const anyUnder = (pathname: string, bases: string[]) => bases.some((base) => under(pathname, base));

const param = (search: string, key: string) => new URLSearchParams(search).get(key);

/** The open video category, carried in the address as ?group=patps. Anything that is not a plain key is ignored. */
export function videoGroupParam(search: string): string | null {
  const group = param(search, 'group');
  return group && /^[a-z][a-z-]*$/.test(group) ? group : null;
}

/** The interview guide is a Learn page only when it was opened from Learn. */
const guideFromLearn = (pathname: string, search: string) =>
  under(pathname, '/app/interview-process') && param(search, 'from') === 'learn';

/** Learn: every training page, the whole video library and its player, scripts, and the guide opened from Learn. */
export function isLearnPath(pathname: string, search = ''): boolean {
  return anyUnder(pathname, ['/app/training', '/app/videos', '/app/scripts']) || guideFromLearn(pathname, search);
}

/** Team: the team page and its tabs, a person's page, My tree, the war room and the roster sweep. */
export function isTeamPath(pathname: string): boolean {
  return anyUnder(pathname, ['/app/team', '/app/members', '/app/person', '/app/tree', '/app/war-room', '/app/roster']);
}

const FORMS_AREA = ['/app/forms', '/app/interviews', '/app/manager-meeting', '/app/one-on-ones', '/app/weekly-one-on-ones'];

/** The interview and 1-on-1 forms opened from Manage, including the interview guide when it was not opened from Learn. */
export function isFormsPath(pathname: string, search = ''): boolean {
  return anyUnder(pathname, FORMS_AREA) || (under(pathname, '/app/interview-process') && !guideFromLearn(pathname, search));
}

/** Everything that lives under the one Manage row: the page, its forms, the guide (not from Learn), leads, rep pipeline, pitch videos. */
export function isManagePath(pathname: string, search = ''): boolean {
  return isFormsPath(pathname, search) || anyUnder(pathname, ['/app/manage', '/app/leads', '/app/rep-pipeline', '/app/pitch-approvals']);
}

export type PhoneTabKey = 'home' | 'training' | 'chat' | 'leaderboard' | 'more';

/** The phone bar always has one tab lit: anything that is not Home, Learn, Chat or Leaderboard belongs to More. */
export function phoneTabKey(pathname: string, search = ''): PhoneTabKey {
  if (pathname === '/app') return 'home';
  if (isLearnPath(pathname, search)) return 'training';
  if (under(pathname, '/app/chat')) return 'chat';
  if (under(pathname, '/app/leaderboard')) return 'leaderboard';
  return 'more';
}

/**
 * The page exactly one level up. Header Back uses it only on a cold open,
 * when there is no earlier in-app screen to return to.
 */
export function explicitBackRoute(pathname: string, search = '', options: { canManage?: boolean } = {}): string {
  const group = videoGroupParam(search);
  if (/^\/app\/training\/pitch\/[^/]+/.test(pathname)) return '/app/training/pitch';
  if (pathname === '/app/training/pitch') return '/app/training';
  if (pathname === '/app/training/manager-videos') return '/app/manage';
  // A video opened from a category goes back to that category, and a category goes back to the Videos overview.
  if (/^\/app\/training\/videos\/[^/]+/.test(pathname)) return group ? `/app/training/videos?group=${group}` : '/app/training/videos';
  if (pathname === '/app/training/videos') return group ? '/app/training/videos' : '/app/training';
  if (/^\/app\/training\/manager-manual\/[^/]+/.test(pathname)) return '/app/training/manager-manual';
  if (pathname === '/app/training/manager-manual') return '/app/training';
  if (pathname === '/app/interview-process') {
    if (guideFromLearn(pathname, search)) return '/app/training/manager';
    return options.canManage === false ? '/app' : '/app/manage?section=interviews';
  }
  if (/^\/app\/interviews\/(legacy\/)?[123]$/.test(pathname)) return '/app/manage';
  if (pathname === '/app/one-on-ones/prep') return '/app/manage?section=weekly-1on1s';
  if (pathname === '/app/manager-meeting') return '/app/manage';
  const lessonMatch = pathname.match(/^\/app\/training\/([^/]+)\/[^/]+/);
  if (lessonMatch) return `/app/training/${lessonMatch[1]}`;
  if (/^\/app\/training\/[^/]+/.test(pathname)) return '/app/training';
  if (pathname === '/app/scripts') return '/app/training';
  if (pathname === '/app/manage') return '/app';
  if (/^\/app\/person\/[^/]+/.test(pathname)) return '/app/team';
  if (['/app/tree', '/app/war-room', '/app/roster/sweep'].includes(pathname)) return '/app/team';
  if (['/app/rep-pipeline', '/app/leads', '/app/pitch-approvals'].includes(pathname)) return '/app/manage';
  if (['/app/chat-look', '/app/appearance', '/app/notifications', '/app/account'].includes(pathname)) return '/app/settings';
  if (['/app/logistics', '/app/estimate-earnings'].includes(pathname)) return '/app/links';
  return '/app';
}
