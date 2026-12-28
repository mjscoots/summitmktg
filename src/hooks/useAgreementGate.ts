import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { isPaperworkExempt } from '@/lib/onboardingAgreement';
import { agreementFor, agreementKey, clearAgreementCache, reloadAgreement, type AgreementState, type AgreementVersion } from '@/lib/entryChecks';

export type { AgreementVersion };

const listeners = new Set<() => void>();

export function useAgreementGate() {
  const { user, session, realRole, isLoading: authLoading } = useAuth();
  const userId = user?.id;
  const key = userId ? agreementKey(userId, session?.user.last_sign_in_at) : null;
  // Owner rule, Dec 28 2026: only the owner is exempt. Managers, admins and presidents sign like everyone else.
  const bypass = isPaperworkExempt(realRole);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{
    key: string | null;
    state: AgreementState;
    loading: boolean;
    error: string | null;
  }>({ key: null, state: { version: null, accepted: false }, loading: true, error: null });

  useEffect(() => {
    const notify = () => setRevision(value => value + 1);
    listeners.add(notify);
    return () => { listeners.delete(notify); };
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!key || !userId) {
      clearAgreementCache();
      setResult({ key, state: { version: null, accepted: false }, loading: false, error: null });
      return;
    }
    let alive = true;
    setResult({ key, state: { version: null, accepted: false }, loading: true, error: null });
    // Usually already running or finished: it starts with the other entry checks at sign-in.
    agreementFor(key, userId).then(state => {
      if (alive) setResult({ key, state, loading: false, error: null });
    }).catch(() => {
      if (alive) setResult({ key, state: { version: null, accepted: false }, loading: false, error: 'Could not load your paperwork. Please try again.' });
    });
    return () => { alive = false; };
  }, [key, userId, authLoading, revision]);

  const refresh = useCallback(async () => {
    if (!key || !userId) return;
    const pending = reloadAgreement(key, userId);
    listeners.forEach(notify => notify());
    try { await pending; } catch { /* The failed read is not kept; the gate shows its own error. */ }
  }, [key, userId]);

  const current = result.key === key;
  const isLoading = authLoading || !current || result.loading;
  return {
    version: current ? result.state.version : null,
    accepted: current && result.state.accepted,
    required: !isLoading && !bypass && Boolean(result.state.version) && !result.state.accepted,
    isLoading,
    error: current ? result.error : null,
    refresh,
  };
}