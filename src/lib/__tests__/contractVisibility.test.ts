import { beforeEach, describe, expect, it, mock } from 'bun:test';

let ids: string[] = [];
let fail = false;
let calls = 0;
mock.module('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: async () => {
      calls += 1;
      return fail ? { data: null, error: new Error('down') } : { data: ids, error: null };
    },
  },
}));

const { isSignedOrOwner, keepVisibleMembers, resetVisibleMembers } = await import('@/lib/contractVisibility');

describe('who is shown on regular screens', () => {
  it('shows someone who signed paperwork', () => {
    expect(isSignedOrOwner({ contract_signed_at: '2026-12-20T00:00:00Z', role: 'rookie' })).toBe(true);
  });

  it('hides a manager, admin or rookie who has not signed', () => {
    expect(isSignedOrOwner({ contract_signed_at: null, role: 'manager' })).toBe(false);
    expect(isSignedOrOwner({ contract_signed_at: null, role: 'admin' })).toBe(false);
    expect(isSignedOrOwner({ role: 'rookie' })).toBe(false);
    expect(isSignedOrOwner(null)).toBe(false);
  });

  it('always shows the owner, by role or by id', () => {
    expect(isSignedOrOwner({ contract_signed_at: null, role: 'owner' })).toBe(true);
    expect(isSignedOrOwner({ contract_signed_at: null }, new Set(['o1']), 'o1')).toBe(true);
    expect(isSignedOrOwner({ contract_signed_at: null }, new Set(['o1']), 'u2')).toBe(false);
  });
});

describe('filtering a list of people', () => {
  beforeEach(() => {
    ids = ['signed', 'owner'];
    fail = false;
    calls = 0;
    resetVisibleMembers();
  });

  it('keeps only people who signed, plus the owner', async () => {
    const rows = [{ user_id: 'signed' }, { user_id: 'unsigned' }, { user_id: 'owner' }];
    expect(await keepVisibleMembers(rows)).toEqual([{ user_id: 'signed' }, { user_id: 'owner' }]);
  });

  it('reads a different id field when told to, and shares one lookup', async () => {
    expect(await keepVisibleMembers([{ id: 'unsigned' }, { id: 'signed' }], (row) => row.id)).toEqual([{ id: 'signed' }]);
    await keepVisibleMembers([{ user_id: 'signed' }]);
    expect(calls).toBe(1);
  });

  it('shows a newly signed person after a reset', async () => {
    expect(await keepVisibleMembers([{ user_id: 'new' }])).toEqual([]);
    ids = ['new'];
    resetVisibleMembers();
    expect(await keepVisibleMembers([{ user_id: 'new' }])).toEqual([{ user_id: 'new' }]);
  });

  it('leaves the list as it came when the lookup fails', async () => {
    fail = true;
    expect(await keepVisibleMembers([{ user_id: 'unsigned' }])).toEqual([{ user_id: 'unsigned' }]);
  });
});
