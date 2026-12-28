CREATE OR REPLACE FUNCTION public.visible_member_ids()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT a.user_id FROM public.rep_agreement_acceptances a
  UNION
  SELECT r.user_id FROM public.user_roles r WHERE r.role = 'owner'::public.app_role;
$$;
REVOKE EXECUTE ON FUNCTION public.visible_member_ids() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.visible_member_ids() TO authenticated, service_role;