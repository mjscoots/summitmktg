import { describe, expect, it } from 'bun:test';
import { canCancel, canDecideOffer, canResend, isDuplicateInviteError, isPendingOwnerResult, needsOwnerApproval, inviteName, inviteRoleLabel, inviteUrl, isValidInviteEmail, smsHref, statusCounts, HIRING_STATUSES } from '@/lib/hiring';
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
    expect(HIRING_STATUSES.filter((status) => canResend({ hiring_status: status, token: 'abc' }))).toEqual(['Sent', 'Opened']);
  });

  it('nothing can be sent without a link, and never while a Manager offer waits for the owner or after it was declined', () => {
    for (const status of HIRING_STATUSES) expect(canResend({ hiring_status: status, token: null })).toBe(false);
    expect(canResend({ hiring_status: 'Needs owner approval', token: 'abc' })).toBe(false);
    expect(canResend({ hiring_status: 'Declined', token: 'abc' })).toBe(false);
  });

  it('only the owner approves or declines a waiting Manager offer; its creator can still cancel it', () => {
    const pending = { hiring_status: 'Needs owner approval' as const };
    expect(needsOwnerApproval(pending)).toBe(true);
    expect(canDecideOffer(pending, 'owner')).toBe(true);
    for (const role of ['admin', 'president', 'manager', 'rookie', null]) expect(canDecideOffer(pending, role)).toBe(false);
    expect(canDecideOffer({ hiring_status: 'Sent' }, 'owner')).toBe(false);
    expect(canCancel('Needs owner approval')).toBe(true);
  });

  it('knows a waiting Manager offer and a duplicate refusal from what the database answers', () => {
    expect(isPendingOwnerResult({ approval_status: 'pending_owner' })).toBe(true);
    expect(isPendingOwnerResult({ approval_status: 'pending_owner', token: null })).toBe(true);
    expect(isPendingOwnerResult({ approval_status: 'approved', token: 'abc' })).toBe(false);
    expect(isPendingOwnerResult({ token: 'abc' })).toBe(false);
    expect(isDuplicateInviteError('Duplicate phone: already belongs to active rep Sam Lee')).toBe(true);
    expect(isDuplicateInviteError('Duplicate email: already belongs to an open offer for Jo Park')).toBe(true);
    expect(isDuplicateInviteError('Not allowed')).toBe(false);
    expect(isDuplicateInviteError(null)).toBe(false);
  });

  it('Signed, Cancelled and Declined links cannot be cancelled', () => {
    expect(HIRING_STATUSES.filter(canCancel)).toEqual(['Needs owner approval', 'Sent', 'Opened', 'Expired']);
  });

  it('counts each status for the filter pills', () => {
    expect(statusCounts([{ hiring_status: 'Sent' }, { hiring_status: 'Sent' }, { hiring_status: 'Signed' }])).toEqual({ All: 3, 'Needs owner approval': 0, Sent: 2, Opened: 0, Signed: 1, Expired: 0, Cancelled: 0, Declined: 0 });
    expect(statusCounts([{ hiring_status: 'Needs owner approval' }, { hiring_status: 'Declined' }])).toMatchObject({ All: 2, 'Needs owner approval': 1, Declined: 1 });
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
