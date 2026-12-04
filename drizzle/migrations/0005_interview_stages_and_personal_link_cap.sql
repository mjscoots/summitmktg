-- Dec 4 2026: 3-call interview stages (approved) + personal-link leads skip the 4-claim cap (approved)

ALTER TABLE public.recruiting_leads
  ADD COLUMN IF NOT EXISTS interview_stage smallint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS next_call_at timestamptz NULL;

-- 0 = not started, 1 = call 1 done, 2 = call 2 done, 3 = call 3 done (decision)
ALTER TABLE public.recruiting_leads
  DROP CONSTRAINT IF EXISTS recruiting_leads_interview_stage_chk;
ALTER TABLE public.recruiting_leads
  ADD CONSTRAINT recruiting_leads_interview_stage_chk CHECK (interview_stage BETWEEN 0 AND 3);

CREATE INDEX IF NOT EXISTS idx_recruiting_leads_next_call
  ON public.recruiting_leads (claimed_by, next_call_at)
  WHERE next_call_at IS NOT NULL;

CREATE OR REPLACE FUNCTION public.set_my_lead_stage(
  _lead_id uuid,
  _stage smallint,
  _next_call_at timestamptz DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  _uid uuid := auth.uid();
  _row recruiting_leads;
BEGIN
  IF _uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
  END IF;
  IF _stage IS NULL OR _stage < 0 OR _stage > 3 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid stage');
  END IF;
  -- Book the next call before you hang up: stages 1 and 2 need a next call date.
  IF _stage IN (1, 2) AND _next_call_at IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Book the next call first');
  END IF;

  UPDATE recruiting_leads
  SET interview_stage = _stage,
      next_call_at = CASE WHEN _stage = 3 THEN NULL ELSE _next_call_at END,
      last_activity_at = now()        -- keeps the 48h release clock honest
  WHERE id = _lead_id AND claimed_by = _uid
  RETURNING * INTO _row;

  IF _row.id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Lead not found');
  END IF;

  RETURN jsonb_build_object('success', true, 'lead', to_jsonb(_row));
END;
$function$;

REVOKE ALL ON FUNCTION public.set_my_lead_stage(uuid, smallint, timestamptz) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.set_my_lead_stage(uuid, smallint, timestamptz) FROM anon;
GRANT EXECUTE ON FUNCTION public.set_my_lead_stage(uuid, smallint, timestamptz) TO authenticated;

CREATE OR REPLACE FUNCTION public.claim_lead(_lead_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _uid uuid := auth.uid();
  _active int;
  _row recruiting_leads;
BEGIN
 IF NOT public.has_role(auth.uid(), 'owner') THEN RETURN '{}'::jsonb; END IF;
  IF _uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
  END IF;

  SELECT count(*) INTO _active FROM recruiting_leads
  WHERE claimed_by = _uid
    AND status IN ('Claimed','Contacted')
    AND COALESCE(ref_code, '') <> 'pipeline-import'
    -- Personal-link leads belong to the rep who sent them and skip the cap.
    AND NOT (referrer_user_id IS NOT NULL AND claimed_by = referrer_user_id);

  IF _active >= 4 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Close out your current leads first.');
  END IF;

  UPDATE recruiting_leads
  SET status = 'Claimed', claimed_by = _uid, claimed_at = now(), last_activity_at = now()
  WHERE id = _lead_id AND status = 'New' AND claimed_by IS NULL
  RETURNING * INTO _row;

  IF _row.id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'That lead was just claimed by someone else.');
  END IF;

  RETURN jsonb_build_object('success', true, 'lead', to_jsonb(_row));
END;
$function$;