CREATE OR REPLACE FUNCTION public.get_day1_rookie_leaderboard()
 RETURNS TABLE(user_id uuid, full_name text, nickname text, avatar_url text, team_name text, total_points integer, rank bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
  WITH ev AS (
    SELECT pe2.user_id, COALESCE(SUM(pe2.points), 0)::integer as pts
    FROM point_events pe2
    WHERE pe2.created_at >= '2027-01-01 07:00:00+00'::timestamptz
      AND pe2.created_at < '2027-01-02 07:00:00+00'::timestamptz
    GROUP BY pe2.user_id
  ),
  -- Same hours formula as get_current_leaderboard, Jan 1 minutes only.
  hrs AS (
    SELECT dtt.user_id,
      COALESCE(SUM(LEAST(FLOOR(dtt.total_minutes / 60.0) * 120, 600)), 0)::integer as pts,
      COALESCE(SUM(dtt.total_minutes), 0)::integer as mins
    FROM daily_training_time dtt
    WHERE dtt.date = DATE '2027-01-01'
    GROUP BY dtt.user_id
  ),
  thr AS (
    SELECT h.user_id, (CASE WHEN h.mins >= 900 THEN 2000 WHEN h.mins >= 600 THEN 1200 WHEN h.mins >= 300 THEN 500 ELSE 0 END)::integer as pts
    FROM hrs h
  ),
  rk AS (
    SELECT p.user_id, p.full_name, p.nickname, p.avatar_url, t.name as team_name,
      (COALESCE(e.pts, 0) + COALESCE(h.pts, 0) + COALESCE(th.pts, 0))::integer as pts
    FROM profiles p
    LEFT JOIN teams t ON t.id = p.team_id
    LEFT JOIN ev e ON e.user_id = p.user_id
    LEFT JOIN hrs h ON h.user_id = p.user_id
    LEFT JOIN thr th ON th.user_id = p.user_id
    LEFT JOIN LATERAL (
      SELECT ur.role::text as r FROM user_roles ur WHERE ur.user_id = p.user_id
      ORDER BY CASE ur.role::text WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 WHEN 'president' THEN 2
        WHEN 'manager' THEN 3 WHEN 'recruiter' THEN 4 ELSE 5 END
      LIMIT 1
    ) rl ON true
    WHERE p.status = 'active' AND p.archived = false
      AND COALESCE(rl.r, 'rookie') = 'rookie'
  )
  SELECT rk.user_id, rk.full_name, rk.nickname, rk.avatar_url, rk.team_name,
    rk.pts as total_points,
    RANK() OVER (ORDER BY rk.pts DESC)::bigint as rank
  FROM rk
  ORDER BY rk.pts DESC, rk.full_name ASC;
END; $function$;

CREATE OR REPLACE FUNCTION public.record_daily_time(_category text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _uid uuid := auth.uid();
  -- Points days are Arizona days; the company_timezone setting is for other features.
  _tz text := 'America/Phoenix';
  _today date;
  _week_start date;
  _week_total integer;
  _is_training integer;
BEGIN
  IF _uid IS NULL THEN RETURN; END IF;
  _today := (now() AT TIME ZONE _tz)::date;
  _week_start := date_trunc('week', (now() AT TIME ZONE _tz))::date;
  _is_training := CASE WHEN COALESCE(_category,'other') IN ('training','video','lesson') THEN 1 ELSE 0 END;

  INSERT INTO public.daily_training_time (user_id, date, app_minutes, total_minutes, training_minutes, video_minutes, lesson_minutes)
  VALUES (_uid, _today, 1, 1, _is_training,
    CASE WHEN _category = 'video' THEN 1 ELSE 0 END,
    CASE WHEN _category = 'lesson' THEN 1 ELSE 0 END)
  ON CONFLICT (user_id, date) DO UPDATE SET
    app_minutes = daily_training_time.app_minutes + 1,
    total_minutes = daily_training_time.total_minutes + 1,
    training_minutes = daily_training_time.training_minutes + _is_training,
    video_minutes = daily_training_time.video_minutes + CASE WHEN _category = 'video' THEN 1 ELSE 0 END,
    lesson_minutes = daily_training_time.lesson_minutes + CASE WHEN _category = 'lesson' THEN 1 ELSE 0 END,
    updated_at = now();

  SELECT COALESCE(SUM(app_minutes), 0) INTO _week_total
  FROM public.daily_training_time
  WHERE user_id = _uid AND date >= _week_start;

  UPDATE public.profiles
  SET time_this_week_minutes = _week_total, week_start = _week_start, updated_at = now()
  WHERE profiles.user_id = _uid;
END;
$function$;

CREATE OR REPLACE FUNCTION public.award_quiz_bonus_points(_user_id uuid, _lesson_id uuid, _score integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE _pts integer := 0; _stored integer; _effective integer;
  _passed integer := LEAST(GREATEST(COALESCE(_score, 0), 0), 100);
BEGIN
  IF NOT public.points_caller_is(_user_id) THEN
    RAISE EXCEPTION 'Not allowed to award points for another user' USING ERRCODE = '42501';
  END IF;
  IF _lesson_id IS NULL THEN RETURN 0; END IF;
  -- The lesson must be completed or passed by this user. A stored score caps the
  -- score used; with no stored score the passed-in score (0-100) is used.
  SELECT lp.quiz_score INTO _stored FROM lesson_progress lp
  WHERE lp.user_id = _user_id AND lp.lesson_id = _lesson_id
    AND (lp.quiz_passed = true OR lp.completed_at IS NOT NULL);
  IF NOT FOUND THEN RETURN 0; END IF;
  _effective := CASE WHEN _stored IS NULL THEN _passed ELSE LEAST(_passed, _stored) END;
  IF _effective >= 100 THEN _pts := 75;
  ELSIF _effective >= 90 THEN _pts := 40;
  ELSIF _effective >= 80 THEN _pts := 20; END IF;
  IF _pts = 0 THEN RETURN 0; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('points:quiz_bonus:' || _user_id::text || ':' || _lesson_id::text, 0));
  IF EXISTS (
    SELECT 1 FROM point_events pe
    WHERE pe.user_id = _user_id AND pe.category = 'quiz_bonus'
      AND pe.created_at >= public.points_season_start()
      AND pe.metadata->>'lesson_id' = _lesson_id::text
  ) THEN RETURN 0; END IF;
  RETURN public.award_points_v2(_user_id, 'quiz_bonus', _pts, jsonb_build_object('lesson_id', _lesson_id, 'score', _effective));
END; $function$;