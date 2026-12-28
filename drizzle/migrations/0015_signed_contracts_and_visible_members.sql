ALTER TABLE public.rep_agreement_acceptances
  ADD COLUMN IF NOT EXISTS signature_data_url text,
  ADD COLUMN IF NOT EXISTS pdf_storage_path text,
  ADD COLUMN IF NOT EXISTS signer_ip text,
  ADD COLUMN IF NOT EXISTS signed_email_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS signed_email_status text,
  ADD COLUMN IF NOT EXISTS signed_email_error text;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS contract_signed_at timestamptz,
  ADD COLUMN IF NOT EXISTS manager_video_url text;

UPDATE public.profiles p
SET contract_signed_at = (SELECT MAX(a.accepted_at) FROM public.rep_agreement_acceptances a WHERE a.user_id = p.user_id)
WHERE EXISTS (SELECT 1 FROM public.rep_agreement_acceptances a WHERE a.user_id = p.user_id);

CREATE OR REPLACE FUNCTION public.sync_profile_contract_signed_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.profiles
  SET contract_signed_at = GREATEST(COALESCE(contract_signed_at, NEW.accepted_at), NEW.accepted_at)
  WHERE user_id = NEW.user_id;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.sync_profile_contract_signed_at() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS sync_profile_contract_signed_at ON public.rep_agreement_acceptances;
CREATE TRIGGER sync_profile_contract_signed_at
AFTER INSERT OR UPDATE ON public.rep_agreement_acceptances
FOR EACH ROW EXECUTE FUNCTION public.sync_profile_contract_signed_at();

CREATE OR REPLACE FUNCTION public.has_signed_contract(_uid uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.rep_agreement_acceptances a WHERE a.user_id = _uid);
$$;

CREATE OR REPLACE FUNCTION public.is_visible_member(_uid uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_signed_contract(_uid) OR public.has_role(_uid, 'owner'::public.app_role);
$$;

REVOKE EXECUTE ON FUNCTION public.has_signed_contract(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_visible_member(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_signed_contract(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_visible_member(uuid) TO authenticated, service_role;

CREATE INDEX IF NOT EXISTS rep_agreement_acceptances_user_id_idx ON public.rep_agreement_acceptances (user_id);

-- Signed PDFs: own folder to add and read, owner and admin read all.
DROP POLICY IF EXISTS "Signers add own signed contract" ON storage.objects;
CREATE POLICY "Signers add own signed contract" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'signed-contracts' AND (storage.foldername(name))[1] = (select auth.uid())::text);

DROP POLICY IF EXISTS "Signers read own signed contract, owner/admin read all" ON storage.objects;
CREATE POLICY "Signers read own signed contract, owner/admin read all" ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'signed-contracts' AND (
    (storage.foldername(name))[1] = (select auth.uid())::text
    OR (select public.has_role((select auth.uid()), 'owner'::public.app_role))
    OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
  )
);

-- Non-owner viewers see another profile only when that person is a visible member.
ALTER POLICY "Managers view their vertical and their tree" ON public.profiles
USING (
  has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'owner'::app_role)
  OR (auth.uid() = user_id)
  OR (
    has_role(auth.uid(), 'manager'::app_role)
    AND (status <> 'nlc'::user_status)
    AND public.is_visible_member(user_id)
    AND (
      (NOT (vertical IS DISTINCT FROM my_vertical()))
      OR (EXISTS (SELECT 1 FROM downline_edges e WHERE e.parent_user_id = auth.uid() AND e.child_user_id = profiles.user_id))
      OR (EXISTS (SELECT 1 FROM downline_edges e WHERE e.child_user_id = auth.uid() AND e.parent_user_id = profiles.user_id))
    )
  )
);

ALTER POLICY "Region leads can view their region" ON public.profiles
USING (
  (region_id IS NOT NULL)
  AND (region_id = region_lead_of(auth.uid()))
  AND ((auth.uid() = user_id) OR public.is_visible_member(user_id))
);

ALTER POLICY "Vertical leads can view their vertical" ON public.profiles
USING (
  is_vertical_lead_of_rep(auth.uid(), user_id)
  AND ((auth.uid() = user_id) OR public.is_visible_member(user_id))
);

ALTER POLICY "presidents read workspace profiles" ON public.profiles
USING (
  is_president_of_rep(auth.uid(), user_id)
  AND ((auth.uid() = user_id) OR public.is_visible_member(user_id))
);

INSERT INTO public.app_settings (key, value)
VALUES ('contract_admin_email', 'admin@trntysales.com')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now();