import { beforeEach, describe, expect, it, mock } from 'bun:test';

type Reply = { data: unknown; error: unknown };
/** Every backend request the code makes, in the order it left. */
let started: string[] = [];
let replies: Record<string, Reply> = {};
/** While set, no request gets an answer, as on a slow connection. */
let hold: Promise<void> | null = null;
let release: () => void = () => {};
const holdReplies = () => { hold = new Promise<void>((resolve) => { release = () => { hold = null; resolve(); }; }); };

function request(name: string) {
  const builder: Record<string, unknown> = {};
  let key = name;
  for (const method of ['select', 'eq', 'in', 'order', 'maybeSingle', 'single']) builder[method] = () => builder;
  builder.insert = () => { key = `insert:${name}`; return builder; };
  builder.then = (resolve: (reply: Reply) => unknown, reject: (reason: unknown) => unknown) => {
    started.push(key);
    return Promise.resolve(hold).then(() => replies[key] ?? { data: null, error: null }).then(resolve, reject);
  };
  return builder;
}
mock.module('@/integrations/supabase/client', () => ({
  supabase: { from: (table: string) => request(table), rpc: (name: string) => request(`rpc:${name}`) },
}));
// The gate screens are only warmed up here; their code is not under test.
for (const path of ['@/components/BootcampGate', '@/components/onboarding/FirstAccessEntryGate', '@/components/workspace/AwaitingIndustryGate']) {
  mock.module(path, () => ({ default: () => null }));
}
const {
  accessStateResource, agreementFor, agreementKey, bootcampResource, createBootcampRow,
  prefetchEntryChecks, recruitGateResource, reloadAgreement, resetEntryChecks,
} = await import('@/lib/entryChecks');
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
const ALL_CHECKS = [
  'app_settings', 'bootcamp_progress', 'profiles', 'rep_agreement_acceptances', 'rep_agreement_versions',
  'rpc:get_my_access_state', 'rpc:recruit_gate_state', 'user_roles',
];

describe('entry checks', () => {
  beforeEach(() => {
    resetEntryChecks();
    started = [];
    hold = null;
    replies = {
      'rpc:get_my_access_state': { data: { approved: true, has_role: true, archived: false }, error: null },
      'rpc:recruit_gate_state': { data: { locked: true, is_recruit: true }, error: null },
      user_roles: { data: [{ role: 'rookie' }], error: null },
      app_settings: { data: [], error: null },
      profiles: { data: { created_at: '2026-12-01T00:00:00Z' }, error: null },
      bootcamp_progress: { data: { id: 'row', bootcamp_completed: false }, error: null },
      'insert:bootcamp_progress': { data: { id: 'new-row', bootcamp_completed: false }, error: null },
      rep_agreement_versions: { data: { id: 'v2', version: '2', title: 'Paperwork', body_md: '' }, error: null },
      rep_agreement_acceptances: { data: [{ version_id: 'v1' }], error: null },
    };
  });

  it('starts every check together at sign-in, before any of them has answered', async () => {
    holdReplies();
    prefetchEntryChecks({ id: 'rep-1', last_sign_in_at: 'now' });
    await tick();
    expect([...started].sort()).toEqual(ALL_CHECKS);
    expect(accessStateResource.read('rep-1').loaded).toBe(false);
    release();
    await tick();
    expect(accessStateResource.read('rep-1').data).toMatchObject({ approved: true });
    expect(recruitGateResource.read('rep-1').data).toMatchObject({ locked: true, items: [] });
    expect(bootcampResource.read('rep-1').data?.progress).toMatchObject({ id: 'row' });
  });

  it('keeps the results for the session: asking again sends nothing, and another person never reads them', async () => {
    prefetchEntryChecks({ id: 'rep-1', last_sign_in_at: 'now' });
    await tick();
    started = [];
    prefetchEntryChecks({ id: 'rep-1', last_sign_in_at: 'now' });
    accessStateResource.ensure('rep-1');
    await agreementFor(agreementKey('rep-1', 'now'), 'rep-1');
    await tick();
    expect(started).toEqual([]);
    expect(accessStateResource.read('someone-else').data).toBeUndefined();
    resetEntryChecks();
    expect(accessStateResource.read('rep-1').loaded).toBe(false);
  });

  it('paperwork counts as signed only when this person accepted the active version', async () => {
    expect(await agreementFor(agreementKey('rep-1', 'a'), 'rep-1')).toMatchObject({ accepted: false, version: { id: 'v2' } });
    replies.rep_agreement_acceptances = { data: [{ version_id: 'v1' }, { version_id: 'v2' }], error: null };
    // The same sign-in keeps its answer until it is read again, as after signing.
    expect((await agreementFor(agreementKey('rep-1', 'a'), 'rep-1')).accepted).toBe(false);
    expect((await reloadAgreement(agreementKey('rep-1', 'a'), 'rep-1')).accepted).toBe(true);
    replies.rep_agreement_versions = { data: null, error: null };
    expect(await agreementFor(agreementKey('rep-1', 'b'), 'rep-1')).toEqual({ version: null, accepted: false });
  });

  it('a failed paperwork read is an error and is never kept as an answer', async () => {
    replies.rep_agreement_versions = { data: null, error: new Error('offline') };
    await expect(agreementFor(agreementKey('rep-1', 'c'), 'rep-1')).rejects.toThrow('offline');
    replies.rep_agreement_versions = { data: { id: 'v2', version: '2', title: 'Paperwork', body_md: '' }, error: null };
    expect((await agreementFor(agreementKey('rep-1', 'c'), 'rep-1')).version?.id).toBe('v2');
  });

  it('the early read never creates a checklist row; the row is created once, only when a page asks', async () => {
    replies.bootcamp_progress = { data: null, error: null };
    prefetchEntryChecks({ id: 'rep-2', last_sign_in_at: 'now' });
    await tick();
    expect(started).not.toContain('insert:bootcamp_progress');
    expect(bootcampResource.read('rep-2').data).toMatchObject({ bypassByRole: false, progress: null });
    await Promise.all([createBootcampRow('rep-2'), createBootcampRow('rep-2')]);
    expect(started.filter((name) => name === 'insert:bootcamp_progress')).toHaveLength(1);
    expect(bootcampResource.read('rep-2').data?.progress).toMatchObject({ id: 'new-row' });
  });

  it('a manager, admin or owner is passed by saved role and never gets a checklist row', async () => {
    for (const role of ['manager', 'admin', 'owner']) {
      resetEntryChecks();
      started = [];
      replies.user_roles = { data: [{ role }], error: null };
      replies.bootcamp_progress = { data: null, error: null };
      await createBootcampRow(`leader-${role}`);
      expect(bootcampResource.read(`leader-${role}`).data).toMatchObject({ bypassByRole: true, progress: null });
      expect(started).not.toContain('insert:bootcamp_progress');
    }
  });

  it('a failed access or first-path read is not kept, so the next page asks again', async () => {
    replies['rpc:get_my_access_state'] = { data: null, error: null };
    replies['rpc:recruit_gate_state'] = { data: null, error: new Error('offline') };
    prefetchEntryChecks({ id: 'rep-3', last_sign_in_at: 'now' });
    await tick();
    expect(accessStateResource.read('rep-3')).toMatchObject({ data: undefined, loaded: true, error: true });
    expect(recruitGateResource.read('rep-3')).toMatchObject({ data: undefined, error: true });
    started = [];
    accessStateResource.ensure('rep-3');
    recruitGateResource.ensure('rep-3');
    await tick();
    expect([...started].sort()).toEqual(['rpc:get_my_access_state', 'rpc:recruit_gate_state']);
  });
});
