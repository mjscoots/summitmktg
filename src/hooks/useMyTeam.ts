import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { sharedRequest } from '@/lib/sharedRequest';
import { getTeamTheme } from '@/lib/teamThemes';

export interface MyTeam {
  id: string;
  name: string;
  slug: string | null;
  logo_url: string | null;
}

/** One read per team per tab, so the crest shows at once on every later screen. */
const cache = new Map<string, MyTeam | null>();

function loadTeam(teamId: string) {
  return sharedRequest(`team:${teamId}`, async () => {
    const { data, error } = await supabase.from('teams').select('id, name, slug, logo_url').eq('id', teamId).maybeSingle();
    if (error) throw error;
    cache.set(teamId, (data as MyTeam | null) ?? null);
    return cache.get(teamId) ?? null;
  });
}

const TEAM_CHANGED = 'summit:team-changed';

/** Call after a team's name or picture changes so every crest on screen reads it again. */
export function refreshMyTeam(teamId: string) {
  cache.delete(teamId);
  window.dispatchEvent(new CustomEvent(TEAM_CHANGED, { detail: teamId }));
}

/** The signed-in person's team and its look. No team gives the Summit look. */
export function useMyTeam() {
  const { profile } = useAuth();
  const teamId = profile?.team_id ?? null;
  const [team, setTeam] = useState<MyTeam | null>(teamId ? cache.get(teamId) ?? null : null);

  useEffect(() => {
    if (!teamId) {
      setTeam(null);
      return;
    }
    if (cache.has(teamId)) {
      setTeam(cache.get(teamId) ?? null);
      return;
    }
    let active = true;
    loadTeam(teamId).then((row) => { if (active) setTeam(row); }).catch(() => { if (active) setTeam(null); });
    return () => { active = false; };
  }, [teamId]);

  useEffect(() => {
    if (!teamId) return;
    const onChange = (event: Event) => {
      if ((event as CustomEvent<string>).detail !== teamId) return;
      loadTeam(teamId).then(setTeam).catch(() => undefined);
    };
    window.addEventListener(TEAM_CHANGED, onChange);
    return () => window.removeEventListener(TEAM_CHANGED, onChange);
  }, [teamId]);

  const theme = useMemo(() => getTeamTheme(team ?? (teamId ? { id: teamId } : null)), [team, teamId]);
  return { team, theme };
}
