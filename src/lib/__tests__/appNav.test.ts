import { describe, expect, it } from 'bun:test';
import { canOpenManage, desktopMain, destinations, manageRow, moreGroups, moreTopRows } from '@/lib/appNav';

const paths = (items: { path: string }[]) => items.map((item) => item.path);
const labels = (items: { label: string }[]) => items.map((item) => item.label);

const everyMenu = (vertical: string, role: string, experience: string) => [
  ...desktopMain(vertical, role, experience),
  ...moreTopRows(role, experience),
  ...moreGroups(vertical, role, experience).flatMap((group) => group.items),
  ...destinations(vertical, role, experience),
];

describe('who gets Team and the one Manage row', () => {
  it('a first-year rep gets Team but no Manage row', () => {
    expect(canOpenManage('rookie', 'rookie')).toBe(false);
    expect(manageRow('rookie', 'rookie')).toBeNull();
    expect(paths(desktopMain('Pest', 'rookie', 'rookie'))).toContain('/app/team');
    expect(paths(desktopMain('Pest', 'rookie', 'rookie'))).not.toContain('/app/manage');
    expect(paths(moreTopRows('rookie', 'rookie'))).toContain('/app/team');
    expect(paths(everyMenu('Pest', 'rookie', 'rookie'))).not.toContain('/app/manage');
  });

  it('everyone else gets one plain Manage row that opens the Manage page', () => {
    const people: [string, string][] = [['rookie', 'veteran'], ['manager', 'veteran'], ['president', 'veteran'], ['admin', 'veteran'], ['owner', 'veteran'], ['manager', 'rookie']];
    for (const [role, experience] of people) {
      expect(canOpenManage(role, experience)).toBe(true);
      expect(manageRow(role, experience)).toMatchObject({ label: 'Manage', path: '/app/manage' });
    }
  });

  it('Members is last in the sidebar list, after Manage and Hiring, in every workspace', () => {
    for (const vertical of ['Pest', 'Fiber', 'Life']) {
      for (const role of ['manager', 'president', 'admin', 'owner']) {
        const main = desktopMain(vertical, role, 'veteran');
        expect(labels(main).slice(-3)).toEqual(['Manage', 'Hiring', 'Members']);
        expect(paths(main).filter((path) => path === '/app/manage')).toHaveLength(1);
      }
      expect(labels(desktopMain(vertical, 'rookie', 'rookie')).slice(-1)).toEqual(['Members']);
    }
  });

  it('Pest manager order is Home, Learn, Ask Trinity, Chat, Events, Leaderboard, Manage, Hiring, then Members', () => {
    expect(labels(desktopMain('Pest', 'manager', 'veteran'))).toEqual(['Home', 'Learn', 'Ask Trinity', 'Chat', 'Events', 'Leaderboard', 'Manage', 'Hiring', 'Members']);
    expect(labels(desktopMain('Pest', 'rookie', 'rookie'))).toEqual(['Home', 'Learn', 'Ask Trinity', 'Chat', 'Events', 'Leaderboard', 'Members']);
  });

  it('the More page has no Manage group for anyone', () => {
    for (const [role, experience] of [['rookie', 'rookie'], ['rookie', 'veteran'], ['manager', 'veteran'], ['owner', 'veteran']]) {
      expect(moreGroups('Pest', role, experience).map((group) => group.title)).not.toContain('Manage');
    }
  });

  it('Team stays its own item for everyone', () => {
    for (const [role, experience] of [['rookie', 'rookie'], ['rookie', 'veteran'], ['manager', 'veteran'], ['owner', 'veteran']]) {
      expect(paths(desktopMain('Pest', role, experience))).toContain('/app/team');
      expect(paths(moreTopRows(role, experience))).toContain('/app/team');
    }
  });

  it('Leads, Interviews, the 1-on-1 forms, New Rep Pipeline and Pitch videos are in no menu', () => {
    for (const vertical of ['Pest', 'Fiber', 'Life']) {
      const everything = everyMenu(vertical, 'owner', 'veteran');
      for (const path of paths(everything)) {
        expect(path.startsWith('/app/leads')).toBe(false);
        expect(path.startsWith('/app/forms')).toBe(false);
        expect(path.startsWith('/app/interviews')).toBe(false);
        expect(path.startsWith('/app/weekly-one-on-ones')).toBe(false);
      }
      expect(paths(everything)).not.toContain('/app/rep-pipeline');
      expect(paths(everything)).not.toContain('/app/pitch-approvals');
      for (const label of ['Leads', 'Interviews', 'Weekly 1-on-1 Forms', 'Forms & 1:1s']) {
        expect(labels(everything)).not.toContain(label);
      }
      expect(everything.some((item) => 'comingSoon' in item)).toBe(false);
    }
  });
});

describe('off-season archive', () => {
  it('Doors mode is in no menu for anyone, in any workspace', () => {
    for (const vertical of ['Pest', 'Fiber', 'Life']) {
      for (const [role, experience] of [['rookie', 'rookie'], ['rookie', 'veteran'], ['manager', 'veteran'], ['admin', 'veteran'], ['owner', 'veteran']]) {
        const everything = everyMenu(vertical, role, experience);
        expect(paths(everything)).not.toContain('/app/doors');
        expect(labels(everything)).not.toContain('Doors mode');
      }
    }
  });
});
