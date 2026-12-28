import { describe, expect, it } from 'bun:test';
import { canCancel, canResend, inviteName, inviteRoleLabel, inviteUrl, isValidInviteEmail, smsHref, statusCounts, HIRING_STATUSES } from '@/lib/hiring';
import { desktopMain, hiringRow, manageRow } from '@/lib/appNav';

describe('who gets the Hiring row', () => {
  it('managers, presidents, admins and the owner get it; a first-year rep never does', () => {
    for (const role of ['manager', 'president', 'admin', 'owner']) {
      expect(hiringRow(role, 'veteran')).toMatchObject({ label: 'Hiring', path: '/app/hiring' });
      expect(desktopMain('Pest', role, 'veteran').map((item) => item.path)).toContain('/app/hiring');
    }
    expect(hiringRow('rookie', 'rookie')).toBeNull();
    expect(hiringRow(null, null)).toBeNull();
    expect(desktopMain('Pest', 'rookie', 'rookie').map((item) => item.path)).not.toContain('/app/hiring');
  });

  it('is shown to exactly the people who get Manage', () => {
    for (const [role, experience] of [['rookie', 'rookie'], ['rookie', 'veteran'], ['manager', 'veteran'], ['president', 'veteran'], ['admin', 'veteran'], ['owner', 'veteran']]) {
      expect(Boolean(hiringRow(role, experience))).toBe(Boolean(manageRow(role, experience)));
    }
  });
});

describe('sending an onboarding link by text', () => {
  const url = inviteUrl('https://summitmktgsales.com', 'abc123');

  it('builds the invite address from the token', () => {
    expect(url).toBe('https://summitmktgsales.com/invite/abc123');
  });

  it('strips everything but digits from the phone and writes the message with the link', () => {
    const href = smsHref('(480) 555-0199', 'Sam', url);
    expect(href.startsWith('sms:4805550199?&body=')).toBe(true);
    expect(decodeURIComponent(href.split('body=')[1])).toBe(
      "Hey Sam, here's your Summit Trinity onboarding link to create your account and sign your agreement: https://summitmktgsales.com/invite/abc123",
    );
  });

  it('still works with no phone number', () => {
    expect(smsHref('', 'Sam', url).startsWith('sms:?&body=')).toBe(true);
    expect(smsHref(null, null, url)).toContain(encodeURIComponent(url));
  });
});

describe('what can be done with a sent link', () => {
  it('only Sent and Opened links can be sent again', () => {
    expect(HIRING_STATUSES.filter(canResend)).toEqual(['Sent', 'Opened']);
  });

  it('Signed and Cancelled links cannot be cancelled', () => {
    expect(HIRING_STATUSES.filter(canCancel)).toEqual(['Sent', 'Opened', 'Expired']);
  });

  it('counts each status for the filter pills', () => {
    expect(statusCounts([{ hiring_status: 'Sent' }, { hiring_status: 'Sent' }, { hiring_status: 'Signed' }])).toEqual({ All: 3, Sent: 2, Opened: 0, Signed: 1, Expired: 0, Cancelled: 0 });
  });

  it('shows the typed name, then the joined name, and the role as Rookie or Manager', () => {
    expect(inviteName({ first_name: 'Sam', last_name: ' Lee ', joined_name: 'Other' })).toBe('Sam Lee');
    expect(inviteName({ first_name: null, last_name: null, joined_name: 'Jo Park' })).toBe('Jo Park');
    expect(inviteRoleLabel({ role: 'manager', experience_level: 'veteran' })).toBe('Manager');
    expect(inviteRoleLabel({ role: 'rep', experience_level: 'rookie' })).toBe('Rookie');
  });

  it('accepts a blank email and refuses a malformed one', () => {
    expect(isValidInviteEmail('')).toBe(true);
    expect(isValidInviteEmail('sam@example.com')).toBe(true);
    expect(isValidInviteEmail('sam@')).toBe(false);
  });
});
