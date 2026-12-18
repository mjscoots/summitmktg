CREATE TABLE public.signup_passes (
  email text PRIMARY KEY,
  invite_id uuid REFERENCES public.invites(id) ON DELETE CASCADE,
  source text NOT NULL CHECK (source IN ('invite', 'staff')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT signup_passes_invite_source CHECK ((source = 'invite') = (invite_id IS NOT NULL))
);
CREATE INDEX signup_passes_invite_id_idx ON public.signup_passes (invite_id);
-- Server only: no app user can read or write a pass.
GRANT ALL ON public.signup_passes TO service_role;
ALTER TABLE public.signup_passes ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _email text;
  _name text;
  _is_fake boolean := false;
  _ref text;
  _recruiter_id uuid;
  _recruiter_name text;
  pass public.signup_passes;
  inv public.invites;
  _manager_id uuid;
  _manager_name text;
BEGIN
  _email := LOWER(TRIM(COALESCE(NEW.email, '')));

  -- Invite only. A pass is written by the server for one email, just before the
  -- account is created, and is spent here. A browser sign-up can never write one.
  DELETE FROM public.signup_passes
   WHERE email = _email AND created_at > now() - interval '10 minutes'
  RETURNING * INTO pass;

  IF pass.email IS NULL THEN
    -- Only the Auth service is refused; direct database loads are not sign-ups.
    IF session_user = 'supabase_auth_admin' THEN
      RAISE EXCEPTION 'Signup needs an invite link' USING ERRCODE = '42501';
    END IF;
  ELSIF pass.invite_id IS NOT NULL THEN
    SELECT * INTO inv FROM public.invites WHERE id = pass.invite_id FOR UPDATE;
    IF inv.id IS NULL OR inv.revoked_at IS NOT NULL OR inv.used_at IS NOT NULL
       OR inv.joined_user_id IS NOT NULL OR inv.expires_at < now() THEN
      RAISE EXCEPTION 'Signup needs a valid unused invite link' USING ERRCODE = '42501';
    END IF;
    _manager_id := COALESCE(inv.manager_id, inv.created_by);
    SELECT full_name INTO _manager_name FROM public.profiles WHERE user_id = _manager_id;
  END IF;

  _name := LOWER(TRIM(COALESCE(NEW.raw_user_meta_data->>'full_name', '')));
  _ref := NULLIF(LOWER(TRIM(COALESCE(
    NEW.raw_user_meta_data->>'ref_code',
    NEW.raw_user_meta_data->>'referred_by',
    ''
  ))), '');

  IF _name IN ('new user', 'test user', 'test', 'admin') THEN
    _is_fake := true;
  END IF;
  IF _email LIKE '%example.invalid%' OR _email LIKE '%poc-%' OR _email LIKE '%inject%'
     OR _email LIKE '%xss%' OR _email LIKE '%sqli%' OR _email LIKE '%rce%'
     OR _email LIKE '%bypass%' OR _email LIKE '%pentest%' THEN
    _is_fake := true;
  END IF;

  IF _is_fake THEN
    INSERT INTO public.profiles (user_id, email, full_name, approved, status, onboarding_status)
    VALUES (
      NEW.id,
      COALESCE(NEW.email, ''),
      COALESCE(NEW.raw_user_meta_data->>'full_name', 'New User'),
      NULL,
      'rejected',
      'pending'
    );
    RETURN NEW;
  END IF;

  IF _ref IS NOT NULL THEN
    SELECT c.assigned_user_id, p.full_name
      INTO _recruiter_id, _recruiter_name
      FROM public.recruiting_ref_codes c
      LEFT JOIN public.profiles p ON p.user_id = c.assigned_user_id
     WHERE lower(c.code) = _ref
     LIMIT 1;
  END IF;

  INSERT INTO public.profiles (
    user_id, email, full_name, approved, status, onboarding_status,
    referred_by, recruiter, recruited_by_user_id, recruited_by_name, phone,
    manager_id, direct_manager
  )
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    false,
    'active',
    'pending',
    _ref,
    _recruiter_name,
    _recruiter_id,
    _recruiter_name,
    NULLIF(TRIM(COALESCE(NEW.raw_user_meta_data->>'phone', '')), ''),
    _manager_id,
    _manager_name
  );

  -- Every new account starts as a rookie, whatever the link or the metadata says.
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'rookie')
  ON CONFLICT (user_id, role) DO NOTHING;

  -- The link is spent in the same transaction that creates the account.
  IF inv.id IS NOT NULL THEN
    UPDATE public.invites
       SET used_by = NEW.id, used_at = now(), joined_user_id = NEW.id
     WHERE id = inv.id;
  END IF;

  RETURN NEW;
END;
$function$;

-- Claiming a link writes the pass for that one email.
CREATE OR REPLACE FUNCTION public.redeem_invite(p_token text, p_first_name text, p_last_name text, p_email text, p_phone text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE inv public.invites;
BEGIN
  IF NOT public.check_rate_limit('invite_redeem_' || p_token, 5, 3600) THEN
    RETURN jsonb_build_object('status','rate_limited');
  END IF;
  IF coalesce(trim(p_first_name),'') = '' OR coalesce(trim(p_last_name),'') = ''
     OR coalesce(trim(p_email),'') = '' THEN
    RETURN jsonb_build_object('status','invalid_input');
  END IF;

  SELECT * INTO inv FROM public.invites WHERE token = p_token FOR UPDATE;
  IF inv.id IS NULL THEN RETURN jsonb_build_object('status','invalid'); END IF;
  IF inv.revoked_at IS NOT NULL THEN RETURN jsonb_build_object('status','revoked'); END IF;
  IF inv.used_at IS NOT NULL OR inv.joined_user_id IS NOT NULL THEN
    RETURN jsonb_build_object('status','used');
  END IF;
  IF inv.expires_at < now() THEN RETURN jsonb_build_object('status','expired'); END IF;

  IF EXISTS (SELECT 1 FROM public.profiles WHERE lower(email) = lower(trim(p_email))) THEN
    RETURN jsonb_build_object('status','account_exists');
  END IF;

  INSERT INTO public.signup_passes (email, invite_id, source)
  VALUES (lower(trim(p_email)), inv.id, 'invite')
  ON CONFLICT (email) DO UPDATE
    SET invite_id = EXCLUDED.invite_id, source = 'invite', created_at = now();

  RETURN jsonb_build_object(
    'status','ok','invite_id',inv.id,'role',inv.role,'vertical',inv.vertical,
    'team_id',inv.team_id,'region',inv.region,
    'manager_id', coalesce(inv.manager_id, inv.created_by),
    'created_by',inv.created_by,
    'full_name', trim(p_first_name) || ' ' || trim(p_last_name),
    'email', lower(trim(p_email)), 'phone', nullif(trim(coalesce(p_phone,'')),'')
  );
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.redeem_invite(text, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.redeem_invite(text, text, text, text, text) TO service_role;