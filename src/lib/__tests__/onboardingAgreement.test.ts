import { describe, expect, it } from 'vitest';
import { NEW_REP_SINCE, isNewRep, isPaperworkExempt, usesNewRepFlow } from '@/lib/onboardingAgreement';

describe('new rep entry gate eligibility', () => {
  it('starts at Dec 17 2026 00:00 Arizona', () => {
    expect(NEW_REP_SINCE).toBe('2026-12-17T07:00:00Z');
    expect(isNewRep('2026-12-17T07:00:00Z')).toBe(true);
    expect(isNewRep('2026-12-17T06:59:59Z')).toBe(false);
    expect(isNewRep(null)).toBe(false);
    expect(isNewRep(undefined)).toBe(false);
  });

  it('skips owners, admins and view-as sessions', () => {
    const created = '2026-12-18T00:00:00Z';
    expect(usesNewRepFlow(created, 'rookie', false)).toBe(true);
    expect(usesNewRepFlow(created, 'manager', false)).toBe(true);
    expect(usesNewRepFlow(created, 'owner', false)).toBe(false);
    expect(usesNewRepFlow(created, 'admin', false)).toBe(false);
    expect(usesNewRepFlow(created, 'rookie', true)).toBe(false);
    expect(usesNewRepFlow('2026-12-01T00:00:00Z', 'rookie', false)).toBe(false);
  });
});

describe('who must sign paperwork', () => {
  it('exempts only the owner', () => {
    expect(isPaperworkExempt('owner')).toBe(true);
    for (const role of ['admin', 'president', 'manager', 'rookie', 'spectator', '', undefined, null]) {
      expect(isPaperworkExempt(role)).toBe(false);
    }
  });
});
