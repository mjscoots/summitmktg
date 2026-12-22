-- 1. One tier per person: a manager row removes the rookie row, a rookie row never
--    sits beside a higher role, and profiles.experience follows the role.
CREATE OR REPLACE FUNCTION public.sync_role_and_experience()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.role = 'manager'::public.app_role THEN
    DELETE FROM public.user_roles
     WHERE user_id = NEW.user_id AND role = 'rookie'::public.app_role;
    UPDATE public.profiles SET experience = 'veteran'::public.experience_level
     WHERE user_id = NEW.user_id AND experience IS DISTINCT FROM 'veteran'::public.experience_level;
  ELSIF NEW.role = 'rookie'::public.app_role THEN
    IF EXISTS (
      SELECT 1 FROM public.user_roles
       WHERE user_id = NEW.user_id
         AND role IN ('manager'::public.app_role, 'admin'::public.app_role,
                      'owner'::public.app_role, 'president'::public.app_role)
    ) THEN
      DELETE FROM public.user_roles WHERE id = NEW.id;
    ELSE
      UPDATE public.profiles SET experience = 'rookie'::public.experience_level
       WHERE user_id = NEW.user_id AND experience IS DISTINCT FROM 'rookie'::public.experience_level;
    END IF;
  END IF;
  RETURN NULL;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.sync_role_and_experience() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS sync_role_and_experience ON public.user_roles;
CREATE TRIGGER sync_role_and_experience
AFTER INSERT OR UPDATE OF role ON public.user_roles
FOR EACH ROW EXECUTE FUNCTION public.sync_role_and_experience();

-- 2. Role change from the Team page: role and experience move together.
CREATE OR REPLACE FUNCTION public.set_downline_rep_role(_rep_user_id uuid, _new_role app_role)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _me uuid := auth.uid();
  _staff boolean;
  _is_pillar boolean;
  _is_manager boolean;
BEGIN
  IF _me IS NULL THEN RAISE EXCEPTION 'Not allowed'; END IF;
  _staff := public.has_role(_me, 'owner') OR public.has_role(_me, 'admin');
  _is_pillar := EXISTS (
    SELECT 1 FROM public.teams t
    WHERE t.leader_id = _me AND COALESCE(t.retired, false) = false
  );
  _is_manager := public.has_role(_me, 'manager') OR public.has_role(_me, 'president');
  IF NOT (_staff OR _is_pillar OR _is_manager) THEN
    RAISE EXCEPTION 'Only managers, team leaders, admins, or owners can change a role';
  END IF;

  IF _rep_user_id IS NULL THEN RAISE EXCEPTION 'Rep is required'; END IF;
  IF _rep_user_id = _me THEN RAISE EXCEPTION 'You cannot change your own role'; END IF;

  IF _new_role NOT IN ('rookie'::public.app_role, 'manager'::public.app_role) THEN
    RAISE EXCEPTION 'Only rookie or manager roles can be assigned here';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = _rep_user_id
      AND ur.role IN ('owner'::public.app_role, 'admin'::public.app_role, 'president'::public.app_role)
  ) THEN
    RAISE EXCEPTION 'Cannot change role of an owner, admin, or president';
  END IF;

  IF NOT _staff AND NOT public.is_in_manager_scope(_me, _rep_user_id) THEN
    RAISE EXCEPTION 'Rep is outside your downline';
  END IF;

  IF _new_role = 'manager'::public.app_role THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (_rep_user_id, 'manager'::public.app_role)
    ON CONFLICT (user_id, role) DO NOTHING;
    DELETE FROM public.user_roles
    WHERE user_id = _rep_user_id AND role = 'rookie'::public.app_role;
    UPDATE public.profiles SET experience = 'veteran'::public.experience_level, updated_at = now()
    WHERE user_id = _rep_user_id AND experience IS DISTINCT FROM 'veteran'::public.experience_level;
  ELSE
    DELETE FROM public.user_roles
    WHERE user_id = _rep_user_id AND role = 'manager'::public.app_role;
    INSERT INTO public.user_roles (user_id, role)
    VALUES (_rep_user_id, 'rookie'::public.app_role)
    ON CONFLICT (user_id, role) DO NOTHING;
    UPDATE public.profiles SET experience = 'rookie'::public.experience_level, updated_at = now()
    WHERE user_id = _rep_user_id AND experience IS DISTINCT FROM 'rookie'::public.experience_level;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'rep_user_id', _rep_user_id,
    'role', _new_role,
    'experience', CASE WHEN _new_role = 'manager'::public.app_role THEN 'veteran' ELSE 'rookie' END
  );
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.set_downline_rep_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_downline_rep_role(uuid, public.app_role) TO authenticated, service_role;

-- 3. Invites: managers may create manager links; owner and admin links are owner only.
CREATE OR REPLACE FUNCTION public.invites_guard_role()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _role text := COALESCE(NEW.role, 'rep');
BEGIN
  IF _role = 'rep' THEN
    RETURN NEW;
  END IF;
  IF _role IN ('owner', 'admin') THEN
    IF NOT public.has_role(NEW.created_by, 'owner') THEN
      RAISE EXCEPTION 'Only the owner can create an owner or admin signup link' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;
  IF _role = 'manager' THEN
    IF NOT (public.has_role(NEW.created_by, 'owner') OR public.has_role(NEW.created_by, 'admin')
            OR public.has_role(NEW.created_by, 'manager')) THEN
      RAISE EXCEPTION 'Only a manager, admin or owner can create a manager signup link' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;
  IF NOT (public.has_role(NEW.created_by, 'owner') OR public.has_role(NEW.created_by, 'admin')) THEN
    RAISE EXCEPTION 'Only an owner or admin can create this signup link' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.invites_guard_role() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.create_manager_invite(_first_name text, _last_name text DEFAULT NULL::text, _phone text DEFAULT NULL::text, _vertical text DEFAULT NULL::text, _team_id uuid DEFAULT NULL::uuid)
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
  _resolved_team_id uuid;
BEGIN
  IF _me IS NULL THEN RAISE EXCEPTION 'Not allowed'; END IF;
  _staff := public.has_role(_me,'admin') OR public.has_role(_me,'owner');
  IF NOT (_staff OR public.has_role(_me,'manager')) THEN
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

  -- A manager's link always lands on the manager's own team.
  IF _staff THEN
    _resolved_team_id := _team_id;
  ELSE
    _resolved_team_id := COALESCE(
      (SELECT team_id FROM public.profiles WHERE user_id = _me LIMIT 1),
      (SELECT id FROM public.teams WHERE leader_id = _me AND COALESCE(retired, false) = false LIMIT 1)
    );
  END IF;

  _token := public.new_invite_token();

  INSERT INTO public.invites (
    token, created_by, role, vertical, team_id, manager_id, experience_level,
    invitee_first_name, invitee_last_name, invitee_phone, expires_at
  )
  VALUES (
    _token, _me, 'manager', _vert, _resolved_team_id, _me, 'veteran'::public.experience_level,
    trim(_first_name), nullif(trim(coalesce(_last_name,'')),''),
    nullif(trim(coalesce(_phone,'')),''), now() + interval '7 days'
  );

  RETURN jsonb_build_object('token', _token, 'vertical', _vert, 'role', 'manager', 'experience_level', 'veteran');
END;
$function$;

-- 4. Signup: a Manager / Veteran link makes a manager, veteran and approved at once.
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
  _team_id uuid;
  _experience public.experience_level := 'rookie';
  _as_manager boolean := false;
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
    _team_id := COALESCE(inv.team_id, (SELECT team_id FROM public.profiles WHERE user_id = _manager_id LIMIT 1));
    -- Manager and Veteran are one role: either mark on the link makes a manager.
    IF inv.role = 'manager' OR inv.experience_level = 'veteran'::public.experience_level THEN
      _as_manager := true;
      _experience := 'veteran';
    END IF;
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
    manager_id, direct_manager, team_id, experience
  )
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    _as_manager,
    'active',
    'pending',
    _ref,
    _recruiter_name,
    _recruiter_id,
    _recruiter_name,
    NULLIF(TRIM(COALESCE(NEW.raw_user_meta_data->>'phone', '')), ''),
    _manager_id,
    _manager_name,
    _team_id,
    _experience
  );

  IF _manager_id IS NOT NULL AND _manager_id <> NEW.id THEN
    INSERT INTO public.downline_edges (parent_user_id, child_user_id, edge_type)
    VALUES (_manager_id, NEW.id, 'manages')
    ON CONFLICT (parent_user_id, child_user_id, edge_type) DO NOTHING;
  END IF;

  -- The role comes only from the invite link, never from sign-up metadata.
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, CASE WHEN _as_manager THEN 'manager'::public.app_role ELSE 'rookie'::public.app_role END)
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

-- 5. Team directory every active member can read: no email, phone or paperwork status.
CREATE OR REPLACE FUNCTION public.get_active_team_directory(_vertical text DEFAULT NULL)
RETURNS TABLE (
  user_id uuid,
  full_name text,
  avatar_url text,
  team_id uuid,
  experience text,
  role text,
  last_active_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT p.user_id, p.full_name, p.avatar_url, p.team_id, p.experience::text,
         CASE
           WHEN EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = p.user_id AND r.role = 'owner'::public.app_role) THEN 'owner'
           WHEN EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = p.user_id AND r.role = 'admin'::public.app_role) THEN 'admin'
           WHEN EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = p.user_id AND r.role = 'president'::public.app_role) THEN 'president'
           WHEN EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = p.user_id AND r.role = 'manager'::public.app_role) THEN 'manager'
           ELSE 'rookie'
         END,
         p.last_active_at
    FROM public.profiles p
   WHERE public.is_active_member((SELECT auth.uid()))
     AND p.archived = false
     AND COALESCE(p.status::text, '') NOT IN ('nlc', 'rejected')
     AND (_vertical IS NULL OR public.is_vertical_member(p.user_id, _vertical))
   ORDER BY p.full_name;
$function$;

REVOKE EXECUTE ON FUNCTION public.get_active_team_directory(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_active_team_directory(text) TO authenticated, service_role;
