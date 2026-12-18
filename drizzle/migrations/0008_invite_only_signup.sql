-- 1. Account creation: invite only.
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
  _token text;
  _staff boolean;
  inv public.invites;
  _manager_id uuid;
  _manager_name text;
BEGIN
  -- app_metadata is server-only: a browser sign-up can never set these keys.
  _token := NULLIF(TRIM(COALESCE(NEW.raw_app_meta_data->>'invite_token', '')), '');
  _staff := COALESCE(NEW.raw_app_meta_data->>'staff_provisioned', '') = 'true';

  IF _token IS NOT NULL THEN
    SELECT * INTO inv FROM public.invites WHERE token = _token FOR UPDATE;
    IF inv.id IS NULL OR inv.revoked_at IS NOT NULL OR inv.used_at IS NOT NULL
       OR inv.joined_user_id IS NOT NULL OR inv.expires_at < now() THEN
      RAISE EXCEPTION 'Signup needs a valid unused invite link' USING ERRCODE = '42501';
    END IF;
    _manager_id := COALESCE(inv.manager_id, inv.created_by);
    SELECT full_name INTO _manager_name FROM public.profiles WHERE user_id = _manager_id;
  ELSIF session_user = 'supabase_auth_admin' AND NOT _staff THEN
    -- Every account the Auth service creates must come from an invite or a staff tool.
    RAISE EXCEPTION 'Signup needs an invite link' USING ERRCODE = '42501';
  END IF;

  _email := LOWER(COALESCE(NEW.email, ''));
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

-- 2. Only an owner or admin can own a link that is not a rookie link.
CREATE OR REPLACE FUNCTION public.invites_guard_role()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF COALESCE(NEW.role, 'rep') <> 'rep'
     AND NOT (public.has_role(NEW.created_by, 'owner') OR public.has_role(NEW.created_by, 'admin')) THEN
    RAISE EXCEPTION 'Only an owner or admin can create a manager signup link' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS invites_guard_role ON public.invites;
CREATE TRIGGER invites_guard_role
  BEFORE INSERT OR UPDATE OF role, created_by ON public.invites
  FOR EACH ROW EXECUTE FUNCTION public.invites_guard_role();

-- 3. Rookie links: managers and above only. A rookie can create no link.
CREATE OR REPLACE FUNCTION public.create_invite(_first_name text, _last_name text DEFAULT NULL::text, _phone text DEFAULT NULL::text, _vertical text DEFAULT NULL::text, _team_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _me uuid := auth.uid();
  _staff boolean;
  _vert text;
  _token text;
BEGIN
  IF _me IS NULL THEN RAISE EXCEPTION 'Not allowed'; END IF;
  _staff := public.has_role(_me,'admin') OR public.has_role(_me,'owner');
  IF NOT (_staff OR public.has_role(_me,'manager') OR public.has_role(_me,'president')) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;
  IF coalesce(trim(_first_name),'') = '' THEN RAISE EXCEPTION 'A first name is required'; END IF;

  _vert := coalesce(nullif(trim(coalesce(_vertical,'')),''),
                    (SELECT coalesce(active_vertical, vertical) FROM public.profiles WHERE user_id = _me),
                    'Pest');
  IF _vert NOT IN ('Pest','Fiber','Life') THEN RAISE EXCEPTION 'Unknown workspace'; END IF;
  IF NOT (_staff OR public.is_vertical_member(_me, _vert)) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;

  _token := public.new_invite_token();

  INSERT INTO public.invites (
    token, created_by, role, vertical, team_id, manager_id,
    invitee_first_name, invitee_last_name, invitee_phone, expires_at
  )
  VALUES (
    _token, _me, 'rep', _vert, _team_id, _me,
    trim(_first_name), nullif(trim(coalesce(_last_name,'')),''),
    nullif(trim(coalesce(_phone,'')),''), now() + interval '7 days'
  );

  RETURN jsonb_build_object('token', _token, 'vertical', _vert, 'role', 'rep');
END;
$function$;

-- 4. Manager links: owner or admin only.
CREATE OR REPLACE FUNCTION public.create_manager_invite(_first_name text, _last_name text DEFAULT NULL::text, _phone text DEFAULT NULL::text, _vertical text DEFAULT NULL::text, _team_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _me uuid := auth.uid();
  _vert text;
  _token text;
BEGIN
  IF _me IS NULL OR NOT (public.has_role(_me,'admin') OR public.has_role(_me,'owner')) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;
  IF coalesce(trim(_first_name),'') = '' THEN RAISE EXCEPTION 'A first name is required'; END IF;

  _vert := coalesce(nullif(trim(coalesce(_vertical,'')),''),
                    (SELECT coalesce(active_vertical, vertical) FROM public.profiles WHERE user_id = _me),
                    'Pest');
  IF _vert NOT IN ('Pest','Fiber','Life') THEN RAISE EXCEPTION 'Unknown workspace'; END IF;

  _token := public.new_invite_token();

  INSERT INTO public.invites (
    token, created_by, role, vertical, team_id, manager_id,
    invitee_first_name, invitee_last_name, invitee_phone, expires_at
  )
  VALUES (
    _token, _me, 'manager', _vert, _team_id, _me,
    trim(_first_name), nullif(trim(coalesce(_last_name,'')),''),
    nullif(trim(coalesce(_phone,'')),''), now() + interval '7 days'
  );

  RETURN jsonb_build_object('token', _token, 'vertical', _vert, 'role', 'manager');
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.create_manager_invite(text, text, text, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_manager_invite(text, text, text, text, uuid) TO authenticated, service_role;

-- 5. Signing the active paperwork turns a manager-link account into an approved manager.
CREATE OR REPLACE FUNCTION public.promote_invited_manager_on_paperwork()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _claims text := current_setting('request.jwt.claims', true);
  _sub text := current_setting('request.jwt.claim.sub', true);
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.rep_agreement_versions v WHERE v.id = NEW.version_id AND v.active) THEN
    RETURN NEW;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.invites i
     WHERE i.joined_user_id = NEW.user_id
       AND i.role IN ('manager', 'vertical lead')
       AND i.revoked_at IS NULL
       AND (public.has_role(i.created_by, 'owner') OR public.has_role(i.created_by, 'admin'))
  ) THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.user_id, 'manager')
  ON CONFLICT (user_id, role) DO NOTHING;
  DELETE FROM public.user_roles WHERE user_id = NEW.user_id AND role = 'rookie';

  -- The profile guards refuse a self-edit of approved. This is a system write,
  -- so it runs without the signer's identity, which is restored right after.
  PERFORM set_config('request.jwt.claims', '', true);
  PERFORM set_config('request.jwt.claim.sub', '', true);
  UPDATE public.profiles SET approved = true WHERE user_id = NEW.user_id AND approved IS DISTINCT FROM true;
  PERFORM set_config('request.jwt.claims', COALESCE(_claims, ''), true);
  PERFORM set_config('request.jwt.claim.sub', COALESCE(_sub, ''), true);

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS promote_invited_manager_on_paperwork ON public.rep_agreement_acceptances;
CREATE TRIGGER promote_invited_manager_on_paperwork
  AFTER INSERT ON public.rep_agreement_acceptances
  FOR EACH ROW EXECUTE FUNCTION public.promote_invited_manager_on_paperwork();