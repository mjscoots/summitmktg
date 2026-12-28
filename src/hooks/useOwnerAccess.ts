import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { buildOwnerAccess } from '@/lib/ownerAccess';

async function loadOwnerAccess() {
  const [profiles, roles, teams, versions, acceptances] = await Promise.all([
    supabase.from('profiles').select('user_id, full_name, email, team_id, manager_id, status, archived').order('user_id'),
    supabase.from('user_roles').select('user_id, role').order('user_id'),
    supabase.from('teams').select('id, name'),
    (supabase as any).from('rep_agreement_versions').select('id, version, title, body_md, active'),
    (supabase as any)
      .from('rep_agreement_acceptances')
      .select('id, user_id, version_id, typed_name, user_agent, accepted_at, signature_data_url, pdf_storage_path, signer_ip, signed_email_status, signed_email_sent_at')
      .order('accepted_at', { ascending: false })
      .order('id'),
  ]);
  const failed = profiles.error || roles.error || teams.error || versions.error || acceptances.error;
  if (failed) throw failed;
  return buildOwnerAccess({
    profiles: (profiles.data ?? []) as any,
    roles: roles.data ?? [],
    teams: teams.data ?? [],
    versions: versions.data ?? [],
    acceptances: acceptances.data ?? [],
  });
}

/** Every signed paperwork record and everyone still to sign. The database returns these to the owner only. */
export function useOwnerAccess() {
  const { user, role } = useAuth();
  return useQuery({
    queryKey: ['owner-access', user?.id],
    queryFn: loadOwnerAccess,
    enabled: Boolean(user?.id) && role === 'owner',
  });
}
