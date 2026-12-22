import { describe, expect, it } from 'bun:test';
import { canOpenManage, desktopMain, manageFor, moreGroups, moreTopRows } from '@/lib/appNav';

const paths = (items: { path: string }[]) => items.map((item) => item.path);

describe('who gets Team and the Manage dropdown', () => {
  it('a first-year rep gets Team but no Manage dropdown', () => {
    expect(canOpenManage('rookie', 'rookie')).toBe(false);
    expect(manageFor('Pest', 'rookie', 'rookie')).toEqual([]);
    expect(paths(desktopMain('Pest', 'rookie', 'rookie'))).toContain('/app/team');
    expect(paths(moreTopRows('rookie', 'rookie'))).toContain('/app/team');
    expect(moreGroups('Pest', 'rookie', 'rookie').map((group) => group.title)).not.toContain('Manage');
  });

  it('a returning rep gets Team and the forms, but not Leads', () => {
    expect(canOpenManage('rookie', 'veteran')).toBe(true);
    expect(paths(desktopMain('Pest', 'rookie', 'veteran'))).toContain('/app/team');
    expect(paths(manageFor('Pest', 'rookie', 'veteran'))).toEqual([
      '/app/forms?section=interviews',
      '/app/forms?section=weekly-1on1s',
      '/app/forms',
    ]);
  });

  it('managers and up get Team as its own item and the four Manage rows, Leads marked coming soon', () => {
    for (const role of ['manager', 'president', 'admin', 'owner']) {
      expect(paths(desktopMain('Pest', role, 'rookie'))).toContain('/app/team');
      expect(paths(desktopMain('Pest', role, 'rookie'))).not.toContain('/app/manage');
      const manage = manageFor('Pest', role, 'rookie');
      expect(manage.map((item) => item.label)).toEqual(['Interviews', 'Weekly 1-on-1 Forms', 'Forms & 1:1s', 'Leads']);
      expect(paths(manage)).not.toContain('/app/team');
      expect(manage.find((item) => item.path === '/app/leads')?.comingSoon).toBe(true);
    }
  });

  it('New Rep Pipeline and Pitch videos are in no menu', () => {
    for (const vertical of ['Pest', 'Fiber', 'Life']) {
      const everything = [
        ...desktopMain(vertical, 'owner', 'veteran'),
        ...manageFor(vertical, 'owner', 'veteran'),
        ...moreTopRows('owner', 'veteran'),
        ...moreGroups(vertical, 'owner', 'veteran').flatMap((group) => group.items),
      ];
      expect(paths(everything)).not.toContain('/app/rep-pipeline');
      expect(paths(everything)).not.toContain('/app/pitch-approvals');
    }
  });
});
