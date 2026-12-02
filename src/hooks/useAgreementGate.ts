import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';

export interface AgreementVersion {
  id: string;
  version: string;
  title: string;
  body_md: string;
}

interface AgreementState {
  version: AgreementVersion | null;
  accepted: boolean;
}

// In-memory only. A new sign-in gets a different key; token refreshes reuse it.
const sessionCache = new Map<string, Promise<AgreementState>>();
const listeners = new Set<() => void>();

async function loadAgreement(userId: string): Promise<AgreementState> {
  const { data: version, error } = await (supabase as any)
    .from('rep_agreement_versions')
    .select('id, version, title, body_md')
    .eq('active', true)
    .maybeSingle();
  if (error) throw error;
  if (!version) return { version: null, accepted: false };

  const { data: acceptance, error: acceptanceError } = await (supabase as any)
    .from('rep_agreement_acceptances')
    .select('id')
    .eq('user_id', userId)
    .eq('version_id', version.id)
    .maybeSingle();
  if (acceptanceError) throw acceptanceError;
  return { version: version as AgreementVersion, accepted: Boolean(acceptance) };
}

export function useAgreementGate() {
  const { user, session, realRole, isLoading: authLoading } = useAuth();
  const userId = user?.id;
  const key = userId ? `${userId}:${session?.user.last_sign_in_at ?? ''}` : null;
  const bypass = ['owner', 'admin', 'manager', 'president'].includes(realRole);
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
      sessionCache.clear();
      setResult({ key, state: { version: null, accepted: false }, loading: false, error: null });
      return;
    }
    let alive = true;
    setResult({ key, state: { version: null, accepted: false }, loading: true, error: null });
    let pending = sessionCache.get(key);
    if (!pending) {
      pending = loadAgreement(userId);
      sessionCache.set(key, pending);
    }
    pending.then(state => {
      if (alive) setResult({ key, state, loading: false, error: null });
    }).catch(() => {
      sessionCache.delete(key);
      if (alive) setResult({ key, state: { version: null, accepted: false }, loading: false, error: 'Could not load your paperwork. Please try again.' });
    });
    return () => { alive = false; };
  }, [key, userId, authLoading, revision]);

  const refresh = useCallback(async () => {
    if (!key || !userId) return;
    const pending = loadAgreement(userId);
    sessionCache.set(key, pending);
    listeners.forEach(notify => notify());
    try { await pending; } catch { sessionCache.delete(key); }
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