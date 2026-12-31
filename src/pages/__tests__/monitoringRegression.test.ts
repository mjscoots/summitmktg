import { describe, expect, it, mock } from 'bun:test';

let reply: { data: unknown; error: unknown } = { data: { success: true }, error: null };
const calls: string[] = [];
mock.module('@/integrations/supabase/client', () => ({ supabase: { rpc: async (name: string, args: { _vertical: string }) => {
  calls.push(`${name}:${args._vertical}`);
  return reply;
} } }));
mock.module('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null }) }));
const { inviteResult, inviteStatusLine } = await import('../InvitePage');
const { inviteErrorText } = await import('../InvitePage');
const { synchronizedWorkspace, persistWorkspace } = await import('@/contexts/WorkspaceContext');

describe('Project monitoring regressions', () => {
  it('shows the rejected-password reason even when the invite function returns HTTP 500', async () => {
    const message = 'Password is known to be weak and easy to guess, please choose a different one.';
    const context = new Response(JSON.stringify({ status: 'error', message }), { status: 500 });
    expect(await inviteResult(null, { context })).toEqual({ status: 'error', message });
    expect(context.bodyUsed).toBe(false);
  });
  it('retains successful invite responses and safely falls back on non-JSON network errors', async () => {
    expect(await inviteResult({ status: 'ok' }, null)).toEqual({ status: 'ok' });
    expect(await inviteResult(null, { context: new Response('Unavailable', { status: 503 }) })).toEqual({});
    expect(await inviteResult(null, {})).toEqual({});
    expect(await inviteResult(null, { context: new Response('null', { status: 500 }) })).toEqual({});
  });
  it('saves Pest on the server before selecting it when the saved workspace is Fiber', async () => {
    calls.length = 0;
    reply = { data: { success: true }, error: null };
    expect(await synchronizedWorkspace('Fiber', 'Pest')).toBe('Pest');
    expect(calls).toEqual(['set_active_vertical:Pest']);
  });
  it('keeps the server workspace when a switch is denied or fails', async () => {
    reply = { data: { success: false }, error: null };
    expect(await synchronizedWorkspace('Life', 'Pest')).toBe('Life');
    expect(await persistWorkspace('Fiber')).toBe(false);
    reply = { data: null, error: new Error('Offline') };
    expect(await synchronizedWorkspace('Fiber', 'Pest')).toBe('Fiber');
  });
  it('does not write when server and displayed workspace already agree', async () => {
    calls.length = 0;
    expect(await synchronizedWorkspace('Pest', 'Pest')).toBe('Pest');
    expect(calls).toEqual([]);
  });
});

describe('what an invite link that cannot be used says', () => {
  it('names an old declined offer, keeps the older lines, and has no waiting-for-approval line', () => {
    expect(inviteStatusLine('pending_approval')).toBe('This invite link is not valid.');
    expect(inviteStatusLine('declined')).toBe('This offer is no longer available.');
    expect(inviteStatusLine('used')).toBe('This invite has already been used.');
    expect(inviteStatusLine('revoked')).toBe('This invite was cancelled.');
    expect(inviteStatusLine('expired')).toBe('This invite has expired.');
    for (const other of ['invalid', '', null, undefined]) expect(inviteStatusLine(other)).toBe('This invite link is not valid.');
  });
});

describe('what a rejected password says', () => {
  it('names a leaked password list instead of quoting the server, and passes other reasons through', () => {
    expect(inviteErrorText('Password is known to be weak and easy to guess, please choose a different one.')).toBe('That password is on a leaked password list. Pick a different one.');
    expect(inviteErrorText('Could not create the account')).toBe('Could not create the account');
  });
});
