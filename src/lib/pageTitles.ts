export const SITE_NAME = 'Summit Trinity';

export const withSiteName = (name: string) => `${name} | ${SITE_NAME}`;

/** Signed-in pages whose tab name is not simply the last word of the address. */
const NAMED: Record<string, string> = {
  '/app': 'Home',
  '/app/rookie': 'Home',
  '/app/manager': 'Home',
  '/app/training': 'Learn',
  '/app/training/pitch': 'Learn Your Pitch',
  '/app/training/manager': 'Manager training',
  '/app/training/videos': 'Videos',
  '/app/training/manager-videos': 'Videos',
  '/app/agreement': 'Paperwork',
  '/app/chat-look': 'Chat look',
  '/app/tree': 'My tree',
  '/app/owner-access': 'Owner Access',
  '/app/owner': 'OWNER',
  '/app/rep-pipeline': 'Rep pipeline',
  '/app/week': 'This week',
  '/app/fiber/ladder': 'Ladder',
  '/app/ask': 'Ask',
  '/app/interview-process': 'Interview process',
  '/app/interviews': 'Interviews',
  '/app/manager-meeting': 'Manager meeting',
  '/app/roster/sweep': 'Roster sweep',
  '/app/weekly-one-on-ones': 'Weekly 1:1s',
  '/app/one-on-ones/prep': '1:1 prep',
  '/app/pitch-approvals': 'Pitch approvals',
  '/app/recruit-pipeline': 'Recruit pipeline',
  '/app/estimate-earnings': 'Estimate earnings',
  '/app/war-room': 'War room',
  '/admin': 'Admin',
  '/admin/team': 'Team',
  '/admin/inbox': 'Inbox',
  '/admin/reports': 'Reports',
  '/command': 'Command',
  '/pending-approval': 'Pending approval',
  '/recruit-course': 'Get started',
  '/summer-checklist': 'Summer checklist',
  '/bootcamp': 'Summer checklist',
  '/bootcamp-lock': 'Summer checklist',
};

/** Pages under these addresses carry a name of their own (a lesson, a video, a person); this is the name until it loads. */
const SECTIONS: [prefix: string, name: string][] = [
  ['/app/training/pitch/', 'Learn Your Pitch'],
  ['/app/training/videos/', 'Videos'],
  ['/app/training/', 'Learn'],
  ['/app/videos', 'Videos'],
  ['/app/person/', 'Profile'],
  ['/app/interviews/', 'Interviews'],
  ['/summer-checklist/', 'Summer checklist'],
  ['/bootcamp/', 'Summer checklist'],
];

const SIGNED_IN = /^\/(app|admin|command|pending-approval|recruit-course|summer-checklist|bootcamp)(\/|$|-)/;

function fromAddress(pathname: string) {
  const last = pathname.split('/').filter(Boolean).pop() ?? '';
  const words = last.replace(/-/g, ' ');
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : 'Home';
}

/**
 * The browser tab name for an address. Signed-in pages get their own name, so the
 * sign-in name can never stay behind after signing in. Public pages get the site's
 * standard name here and then set their own (sign-in only ever does so on /login).
 */
export function pageTitleForPath(pathname: string, publicTitle: string): string {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (NAMED[path]) return withSiteName(NAMED[path]);
  const section = SECTIONS.find(([prefix]) => path.startsWith(prefix));
  if (section) return withSiteName(section[1]);
  if (SIGNED_IN.test(path)) return withSiteName(fromAddress(path));
  return publicTitle;
}
