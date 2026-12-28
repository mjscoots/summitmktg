import { describe, expect, it } from 'bun:test';
import { buildOwnerAccess, matchesPerson, arizonaDateTime, type OwnerAccessAcceptance, type OwnerAccessProfile } from '@/lib/ownerAccess';
import { ownerAccessRow } from '@/lib/appNav';

const profile = (user_id: string, extra: Partial<OwnerAccessProfile> = {}): OwnerAccessProfile => ({
  user_id, full_name: `Person ${user_id}`, email: `${user_id}@example.com`, team_id: null, manager_id: null, status: 'approved', archived: false, ...extra,
});
const acceptance = (id: string, user_id: string, version_id: string, accepted_at: string, extra: Partial<OwnerAccessAcceptance> = {}): OwnerAccessAcceptance => ({
  id, user_id, version_id, typed_name: `Typed ${user_id}`, user_agent: null, accepted_at, signature_data_url: null, pdf_storage_path: null, signer_ip: null, signed_email_status: null, signed_email_sent_at: null, ...extra,
});
const versions = [
  { id: 'old', version: '2.2', title: 'Agreement', body_md: 'Old', active: false },
  { id: 'new', version: '2.3', title: 'Agreement', body_md: 'New', active: true },
];

describe('Owner Access menu row', () => {
  it('shows for the owner only', () => {
    expect(ownerAccessRow('owner')).toMatchObject({ label: 'Owner Access', path: '/app/owner-access' });
    for (const role of ['admin', 'president', 'manager', 'rookie', null, undefined]) expect(ownerAccessRow(role)).toBeNull();
  });
});

describe('Owner Access lists', () => {
  const data = buildOwnerAccess({
    profiles: [
      profile('owner'),
      profile('mgr', { team_id: 't1' }),
      profile('rep', { team_id: 't1', manager_id: 'mgr' }),
      profile('fresh', { manager_id: 'mgr', status: 'pending' }),
      profile('gone', { archived: true }),
      profile('left', { archived: true }),
    ],
    roles: [{ user_id: 'owner', role: 'owner' }, { user_id: 'mgr', role: 'rookie' }, { user_id: 'mgr', role: 'manager' }],
    teams: [{ id: 't1', name: 'Alpha' }],
    versions,
    acceptances: [
      acceptance('a1', 'mgr', 'old', '2026-12-20T00:00:00Z'),
      acceptance('a2', 'mgr', 'new', '2026-12-10T00:00:00Z', { signature_data_url: 'data:image/png;base64,AAAA', pdf_storage_path: 'mgr/new.pdf' }),
      acceptance('a3', 'rep', 'old', '2026-12-25T00:00:00Z'),
      acceptance('a4', 'left', 'old', '2026-11-01T00:00:00Z'),
    ],
  });

  it('lists each signer once, preferring the signature on the active paperwork', () => {
    expect(data.signed.map((row) => row.userId)).toEqual(['rep', 'mgr', 'left']);
    const mgr = data.signed.find((row) => row.userId === 'mgr')!;
    expect(mgr.acceptance.id).toBe('a2');
    expect(mgr).toMatchObject({ drawn: true, currentVersion: true, role: 'Manager', team: 'Alpha' });
    expect(data.signed.find((row) => row.userId === 'rep')).toMatchObject({ drawn: false, currentVersion: false, role: 'Rookie', manager: 'Person mgr' });
  });

  it('keeps a signed record when the account was archived later', () => {
    expect(data.signed.find((row) => row.userId === 'left')).toMatchObject({ archived: true });
  });

  it('lists as not signed only active accounts with no signature, never the owner', () => {
    expect(data.unsigned.map((row) => row.userId)).toEqual(['fresh']);
    expect(data.unsigned[0]).toMatchObject({ status: 'Pending', manager: 'Person mgr', role: 'Rookie' });
  });

  it('searches name, email, team and manager', () => {
    const rep = data.signed.find((row) => row.userId === 'rep')!;
    expect(matchesPerson(rep, 'alpha')).toBe(true);
    expect(matchesPerson(rep, 'REP@example')).toBe(true);
    expect(matchesPerson(rep, 'person mgr')).toBe(true);
    expect(matchesPerson(rep, 'zzz')).toBe(false);
  });

  it('shows signing times in Arizona time', () => {
    expect(arizonaDateTime('2026-12-28T23:03:00Z')).toBe('Dec 28, 2026, 4:03 PM MST');
  });
});
