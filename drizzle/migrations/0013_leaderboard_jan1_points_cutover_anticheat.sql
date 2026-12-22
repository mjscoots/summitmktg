-- Leaderboard simplification, Jan 1 2027 (America/Phoenix) points cutover, anti-farming and Day 1 rookie standings.
-- No rows are changed or removed. Points count from 2027-01-01 00:00 America/Phoenix = 2027-01-01 07:00:00+00.

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.points_season_start()
RETURNS timestamptz
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $fn$ SELECT '2027-01-01 07:00:00+00'::timestamptz $fn$;

-- True when the caller is the user the points are for, the service role,
-- a database trigger, or a direct database session with no signed-in user.
CREATE OR REPLACE FUNCTION public.points_caller_is(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path TO 'public'
AS $fn$
  SELECT COALESCE(auth.uid() = _user_id, false)
      OR COALESCE(auth.role(), '') = 'service_role'
      OR pg_trigger_depth() > 0
      OR (auth.uid() IS NULL AND auth.role() IS NULL
          AND session_user NOT IN ('authenticator', 'anon', 'authenticated'))
$fn$;

-- True when the caller is a manager, president, admin or owner (or the service role).
CREATE OR REPLACE FUNCTION public.points_caller_is_leader()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
  SELECT COALESCE(auth.role(), '') = 'service_role'
      OR (auth.uid() IS NOT NULL AND (
            public.has_role(auth.uid(), 'manager'::app_role)
         OR public.has_role(auth.uid(), 'president'::app_role)
         OR public.has_role(auth.uid(), 'admin'::app_role)
         OR public.has_role(auth.uid(), 'owner'::app_role)))
$fn$;

REVOKE ALL ON FUNCTION public.points_season_start() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.points_caller_is(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.points_caller_is_leader() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.points_season_start() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.points_caller_is(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.points_caller_is_leader() TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- award_points_v2: internal only. Fixed amounts, no negatives, AZ day, dedupe.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.award_points_v2(_user_id uuid, _category text, _points integer, _metadata jsonb DEFAULT '{}'::jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _today date := (NOW() AT TIME ZONE 'America/Phoenix')::date;
  _start timestamptz := public.points_season_start();
  _meta jsonb := COALESCE(_metadata, '{}'::jsonb);
  _current integer; _max_cap integer; _actual integer; _pts integer;
  _key_name text; _key text;
BEGIN
  IF _user_id IS NULL OR _category IS NULL THEN RETURN 0; END IF;

  -- Fixed categories ignore the amount passed in.
  _pts := CASE _category
    WHEN 'video' THEN 40
    WHEN 'chat' THEN 15
    WHEN 'reaction_given' THEN 2
    WHEN 'reaction_received' THEN 10
    WHEN 'one_on_one' THEN 50
    WHEN 'pitch_approval' THEN 25
    WHEN 'sale' THEN 25
    WHEN 'lesson' THEN LEAST(COALESCE(_points, 0), 60)
    WHEN 'quiz_bonus' THEN LEAST(COALESCE(_points, 0), 75)
    ELSE COALESCE(_points, 0) END;
  IF _pts <= 0 THEN RETURN 0; END IF;

  -- Once per person per week (1:1) and once per person per request (pitch approval).
  _key_name := CASE _category WHEN 'one_on_one' THEN 'week_start' WHEN 'pitch_approval' THEN 'request_id' ELSE NULL END;
  IF _key_name IS NOT NULL THEN
    _key := _meta->>_key_name;
    IF _key IS NULL OR _key = '' THEN RETURN 0; END IF;
    PERFORM pg_advisory_xact_lock(hashtextextended('points:' || _category || ':' || _user_id::text || ':' || _key, 0));
    IF EXISTS (
      SELECT 1 FROM point_events pe
      WHERE pe.user_id = _user_id AND pe.category = _category
        AND pe.created_at >= _start AND pe.metadata->>_key_name = _key
    ) THEN RETURN 0; END IF;
  END IF;

  _max_cap := CASE _category
    WHEN 'hours' THEN 600 WHEN 'chat' THEN 400 WHEN 'lesson' THEN 300
    WHEN 'video' THEN 200 WHEN 'manual' THEN 300
    WHEN 'reaction_received' THEN 100 WHEN 'reaction_given' THEN 50
    ELSE NULL END;
  INSERT INTO daily_point_caps (user_id, date) VALUES (_user_id, _today) ON CONFLICT (user_id, date) DO NOTHING;
  IF _max_cap IS NOT NULL THEN
    SELECT CASE _category
      WHEN 'hours' THEN dpc.hours_points WHEN 'chat' THEN dpc.chat_points
      WHEN 'lesson' THEN dpc.lesson_points WHEN 'video' THEN dpc.video_points
      WHEN 'manual' THEN dpc.manual_points
      WHEN 'reaction_received' THEN dpc.reaction_received_points
      WHEN 'reaction_given' THEN dpc.reaction_given_points END
    INTO _current FROM daily_point_caps dpc WHERE dpc.user_id = _user_id AND dpc.date = _today
    FOR UPDATE;
    _actual := LEAST(_pts, GREATEST(0, _max_cap - COALESCE(_current, 0)));
    IF _actual <= 0 THEN RETURN 0; END IF;
    UPDATE daily_point_caps SET
      hours_points = CASE WHEN _category='hours' THEN COALESCE(hours_points,0)+_actual ELSE hours_points END,
      chat_points = CASE WHEN _category='chat' THEN COALESCE(chat_points,0)+_actual ELSE chat_points END,
      lesson_points = CASE WHEN _category='lesson' THEN COALESCE(lesson_points,0)+_actual ELSE lesson_points END,
      video_points = CASE WHEN _category='video' THEN COALESCE(video_points,0)+_actual ELSE video_points END,
      manual_points = CASE WHEN _category='manual' THEN COALESCE(manual_points,0)+_actual ELSE manual_points END,
      reaction_received_points = CASE WHEN _category='reaction_received' THEN COALESCE(reaction_received_points,0)+_actual ELSE reaction_received_points END,
      reaction_given_points = CASE WHEN _category='reaction_given' THEN COALESCE(reaction_given_points,0)+_actual ELSE reaction_given_points END
    WHERE daily_point_caps.user_id = _user_id AND daily_point_caps.date = _today;
  ELSE
    _actual := _pts;
  END IF;
  INSERT INTO point_events (user_id, category, points, metadata) VALUES (_user_id, _category, _actual, _meta);
  RETURN _actual;
END; $function$;

REVOKE EXECUTE ON FUNCTION public.award_points_v2(uuid, text, integer, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.award_points_v2(uuid, text, integer, jsonb) TO service_role;
REVOKE EXECUTE ON FUNCTION public.award_training_points(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.award_training_points(uuid, integer) TO service_role;

-- ---------------------------------------------------------------------------
-- Self-earned awards: caller must be the earner; each thing earns once from Jan 1 2027 AZ.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.award_video_watch_points(_user_id uuid, _video_id text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.points_caller_is(_user_id) THEN
    RAISE EXCEPTION 'Not allowed to award points for another user' USING ERRCODE = '42501';
  END IF;
  IF _video_id IS NULL OR _video_id = '' THEN RETURN 0; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('points:video:' || _user_id::text || ':' || _video_id, 0));
  IF EXISTS (
    SELECT 1 FROM point_events pe
    WHERE pe.user_id = _user_id AND pe.category = 'video'
      AND pe.created_at >= public.points_season_start()
      AND pe.metadata->>'video_id' = _video_id
  ) THEN RETURN 0; END IF;
  -- Only a video this person has actually finished earns points.
  IF NOT EXISTS (
    SELECT 1 FROM video_progress vp
    WHERE vp.user_id = _user_id AND vp.video_id::text = _video_id AND vp.watched = true
  ) THEN RETURN 0; END IF;
  RETURN public.award_points_v2(_user_id, 'video', 40, jsonb_build_object('video_id', _video_id));
END; $function$;

CREATE OR REPLACE FUNCTION public.award_lesson_completion_points(_user_id uuid, _lesson_id uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _today date := (NOW() AT TIME ZONE 'America/Phoenix')::date;
  _count integer; _pts integer;
BEGIN
  IF NOT public.points_caller_is(_user_id) THEN
    RAISE EXCEPTION 'Not allowed to award points for another user' USING ERRCODE = '42501';
  END IF;
  IF _lesson_id IS NULL THEN RETURN 0; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('points:lesson:' || _user_id::text || ':' || _lesson_id::text, 0));
  IF EXISTS (
    SELECT 1 FROM point_events pe
    WHERE pe.user_id = _user_id AND pe.category = 'lesson'
      AND pe.created_at >= public.points_season_start()
      AND pe.metadata->>'lesson_id' = _lesson_id::text
  ) THEN RETURN 0; END IF;
  -- Only a lesson this person has actually completed earns points.
  IF NOT EXISTS (
    SELECT 1 FROM lesson_progress lp
    WHERE lp.user_id = _user_id AND lp.lesson_id = _lesson_id AND lp.completed_at IS NOT NULL
  ) THEN RETURN 0; END IF;
  INSERT INTO daily_point_caps (user_id, date) VALUES (_user_id, _today) ON CONFLICT (user_id, date) DO NOTHING;
  SELECT COALESCE(dpc.lessons_completed_today, 0) INTO _count FROM daily_point_caps dpc
  WHERE dpc.user_id = _user_id AND dpc.date = _today FOR UPDATE;
  IF _count < 3 THEN _pts := 60;
  ELSIF _count < 6 THEN _pts := 30;
  ELSE _pts := 10; END IF;
  UPDATE daily_point_caps SET lessons_completed_today = COALESCE(lessons_completed_today, 0) + 1
  WHERE daily_point_caps.user_id = _user_id AND daily_point_caps.date = _today;
  RETURN public.award_points_v2(_user_id, 'lesson', _pts, jsonb_build_object('lesson_id', _lesson_id));
END; $function$;

CREATE OR REPLACE FUNCTION public.award_quiz_bonus_points(_user_id uuid, _lesson_id uuid, _score integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE _pts integer := 0; _stored integer; _effective integer;
BEGIN
  IF NOT public.points_caller_is(_user_id) THEN
    RAISE EXCEPTION 'Not allowed to award points for another user' USING ERRCODE = '42501';
  END IF;
  IF _lesson_id IS NULL THEN RETURN 0; END IF;
  -- The stored result decides: it must exist, be passed, and caps the score used.
  SELECT lp.quiz_score INTO _stored FROM lesson_progress lp
  WHERE lp.user_id = _user_id AND lp.lesson_id = _lesson_id
    AND lp.quiz_passed = true AND lp.quiz_score IS NOT NULL;
  IF NOT FOUND THEN RETURN 0; END IF;
  _effective := LEAST(COALESCE(_score, 0), _stored);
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

CREATE OR REPLACE FUNCTION public.award_reaction_points(_reactor_user_id uuid, _author_user_id uuid, _message_id text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.points_caller_is(_reactor_user_id) THEN
    RAISE EXCEPTION 'Not allowed to award points for another user' USING ERRCODE = '42501';
  END IF;
  IF _message_id IS NULL OR _author_user_id IS NULL OR _reactor_user_id = _author_user_id THEN RETURN; END IF;
  -- The message must exist, belong to that author, and carry this person's reaction.
  IF NOT EXISTS (
    SELECT 1 FROM chat_messages m
    WHERE m.id::text = _message_id AND m.user_id = _author_user_id
  ) THEN RETURN; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM chat_reactions r
    WHERE r.message_id::text = _message_id AND r.user_id = _reactor_user_id
  ) THEN RETURN; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('points:reaction:' || _reactor_user_id::text || ':' || _message_id, 0));
  IF EXISTS (
    SELECT 1 FROM point_events pe
    WHERE pe.created_at >= public.points_season_start()
      AND pe.metadata->>'message_id' = _message_id
      AND ((pe.user_id = _reactor_user_id AND pe.category = 'reaction_given')
        OR (pe.category = 'reaction_received' AND pe.metadata->>'reactor_id' = _reactor_user_id::text))
  ) THEN RETURN; END IF;
  PERFORM public.award_points_v2(_reactor_user_id, 'reaction_given', 2, jsonb_build_object('message_id', _message_id));
  PERFORM public.award_points_v2(_author_user_id, 'reaction_received', 10,
    jsonb_build_object('message_id', _message_id, 'reactor_id', _reactor_user_id));
END; $function$;

-- ---------------------------------------------------------------------------
-- Daily login: AZ day only, caller must be the earner, one award per day.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.record_daily_login(_user_id uuid, _timezone text DEFAULT 'America/Phoenix'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  -- The day always turns over at midnight America/Phoenix; a timezone passed in is ignored.
  _today date := (now() AT TIME ZONE 'America/Phoenix')::date;
  _row daily_login_streaks%ROWTYPE;
  _new_streak integer;
  _points integer := 0;
  _milestone text := NULL;
BEGIN
  IF NOT public.points_caller_is(_user_id) THEN
    RAISE EXCEPTION 'Not allowed to record a login for another user' USING ERRCODE = '42501';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('points:daily_login:' || _user_id::text, 0));

  SELECT * INTO _row FROM daily_login_streaks WHERE user_id = _user_id;

  -- First ever login
  IF NOT FOUND THEN
    INSERT INTO daily_login_streaks (user_id, current_streak, longest_streak, last_login_date, total_days_active, streak_points_awarded)
    VALUES (_user_id, 1, 1, _today, 1, 10);

    INSERT INTO point_events (user_id, category, points, metadata)
    VALUES (_user_id, 'streak', 10, '{"reason":"daily_login","day":1}'::jsonb);

    RETURN jsonb_build_object(
      'current_streak', 1,
      'longest_streak', 1,
      'points_awarded', 10,
      'milestone', 'Day 1',
      'already_recorded', false
    );
  END IF;

  -- Already logged in today (or a later day was recorded under the old per-device timezone)
  IF _row.last_login_date >= _today THEN
    RETURN jsonb_build_object(
      'current_streak', _row.current_streak,
      'longest_streak', _row.longest_streak,
      'points_awarded', 0,
      'milestone', NULL,
      'already_recorded', true
    );
  END IF;

  -- Consecutive day
  IF _row.last_login_date = _today - 1 THEN
    _new_streak := _row.current_streak + 1;
  ELSE
    _new_streak := 1;
  END IF;

  _points := 10; -- base daily login
  IF _new_streak = 3 THEN _points := _points + 50; _milestone := '3 Day Streak!';
  ELSIF _new_streak = 7 THEN _points := _points + 150; _milestone := '7 Day Streak!';
  ELSIF _new_streak = 14 THEN _points := _points + 300; _milestone := '14 Day Streak!';
  ELSIF _new_streak = 21 THEN _points := _points + 500; _milestone := '21 Day Streak!';
  ELSIF _new_streak = 30 THEN _points := _points + 1000; _milestone := '30 Day Streak!';
  ELSIF _new_streak = 60 THEN _points := _points + 2000; _milestone := '60 Day Streak!';
  ELSIF _new_streak = 90 THEN _points := _points + 3000; _milestone := '90 Day Streak!';
  END IF;

  UPDATE daily_login_streaks
  SET current_streak = _new_streak,
      longest_streak = GREATEST(_row.longest_streak, _new_streak),
      last_login_date = _today,
      total_days_active = _row.total_days_active + 1,
      streak_points_awarded = _row.streak_points_awarded + _points,
      previous_streak = CASE WHEN _new_streak = 1 AND _row.current_streak > 1 THEN _row.current_streak ELSE 0 END,
      updated_at = now()
  WHERE user_id = _user_id;

  INSERT INTO point_events (user_id, category, points, metadata)
  VALUES (_user_id, 'streak', _points, jsonb_build_object('reason', 'daily_login', 'day', _new_streak));

  RETURN jsonb_build_object(
    'current_streak', _new_streak,
    'longest_streak', GREATEST(_row.longest_streak, _new_streak),
    'points_awarded', _points,
    'milestone', _milestone,
    'already_recorded', false
  );
END;
$function$;

-- ---------------------------------------------------------------------------
-- Manager-only awards with fixed amounts
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.award_one_on_one_points(_user_id uuid, _week_start date)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_monday date := date_trunc('week', (now() AT TIME ZONE 'America/Phoenix'))::date;
BEGIN
  IF NOT public.points_caller_is_leader() THEN
    RAISE EXCEPTION 'Only managers can award 1:1 points' USING ERRCODE = '42501';
  END IF;
  IF _user_id IS NULL OR _week_start IS NULL THEN RETURN 0; END IF;
  IF auth.uid() IS NOT NULL AND _user_id = auth.uid() THEN RETURN 0; END IF;
  -- The week must be a Monday, this week or the one either side of it.
  IF _week_start <> date_trunc('week', _week_start::timestamp)::date
     OR abs(_week_start - v_monday) > 7 THEN RETURN 0; END IF;
  IF NOT EXISTS (SELECT 1 FROM profiles p WHERE p.user_id = _user_id AND p.archived = false) THEN RETURN 0; END IF;
  RETURN public.award_points_v2(_user_id, 'one_on_one', 50,
    jsonb_build_object('week_start', _week_start, 'awarded_by', auth.uid()));
END; $function$;

CREATE OR REPLACE FUNCTION public.award_pitch_approval_points(_user_id uuid, _request_id uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.points_caller_is_leader() THEN
    RAISE EXCEPTION 'Only managers can award pitch approval points' USING ERRCODE = '42501';
  END IF;
  IF _user_id IS NULL OR _request_id IS NULL THEN RETURN 0; END IF;
  IF auth.uid() IS NOT NULL AND _user_id = auth.uid() THEN RETURN 0; END IF;
  -- Only a request that belongs to this person and has been approved earns points.
  IF NOT EXISTS (
    SELECT 1 FROM pitch_approval_requests r
    WHERE r.id = _request_id AND r.user_id = _user_id AND r.status = 'approved'
  ) THEN RETURN 0; END IF;
  RETURN public.award_points_v2(_user_id, 'pitch_approval', 25,
    jsonb_build_object('request_id', _request_id, 'awarded_by', auth.uid()));
END; $function$;

REVOKE ALL ON FUNCTION public.award_one_on_one_points(uuid, date) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.award_pitch_approval_points(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.award_one_on_one_points(uuid, date) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.award_pitch_approval_points(uuid, uuid) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Leaderboards: every active, unarchived member; official points from Jan 1 2027 AZ.
-- ---------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.get_current_leaderboard(text);
CREATE FUNCTION public.get_current_leaderboard(_vertical text DEFAULT NULL::text)
 RETURNS TABLE(user_id uuid, full_name text, nickname text, avatar_url text, team_name text, total_points integer, hours_points integer, threshold_bonus integer, login_points integer, streak_points integer, chat_points integer, lesson_points integer, video_points integer, manual_points integer, reaction_points integer, one_on_one_points integer, time_this_week_minutes integer, current_streak integer, rank bigint, role text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_monday date := date_trunc('week', (NOW() AT TIME ZONE 'America/Phoenix'))::date;
  v_ws date := GREATEST(v_monday, DATE '2027-01-01');
  v_from timestamptz := GREATEST((v_monday::timestamp AT TIME ZONE 'America/Phoenix'), public.points_season_start());
BEGIN
  RETURN QUERY
  WITH hrs AS (
    SELECT dtt.user_id,
      COALESCE(SUM(LEAST(FLOOR(dtt.total_minutes / 60.0) * 120, 600)) FILTER (WHERE dtt.date >= v_ws), 0)::integer as pts,
      COALESCE(SUM(dtt.total_minutes) FILTER (WHERE dtt.date >= v_ws), 0)::integer as pts_mins,
      COALESCE(SUM(dtt.total_minutes), 0)::integer as mins
    FROM daily_training_time dtt WHERE dtt.date >= v_monday GROUP BY dtt.user_id
  ),
  thr AS (
    SELECT h.user_id, (CASE WHEN h.pts_mins >= 900 THEN 2000 WHEN h.pts_mins >= 600 THEN 1200 WHEN h.pts_mins >= 300 THEN 500 ELSE 0 END)::integer as pts
    FROM hrs h
  ),
  pe AS (
    SELECT pe2.user_id,
      COALESCE(SUM(pe2.points), 0)::integer as all_pts,
      COALESCE(SUM(pe2.points) FILTER (WHERE pe2.category = 'daily_login'), 0)::integer as login_pts,
      COALESCE(SUM(pe2.points) FILTER (WHERE pe2.category = 'streak'), 0)::integer as streak_pts,
      COALESCE(SUM(pe2.points) FILTER (WHERE pe2.category = 'chat'), 0)::integer as chat_pts,
      COALESCE(SUM(pe2.points) FILTER (WHERE pe2.category IN ('lesson','quiz_bonus')), 0)::integer as lesson_pts,
      COALESCE(SUM(pe2.points) FILTER (WHERE pe2.category = 'video'), 0)::integer as video_pts,
      COALESCE(SUM(pe2.points) FILTER (WHERE pe2.category = 'manual'), 0)::integer as manual_pts,
      COALESCE(SUM(pe2.points) FILTER (WHERE pe2.category IN ('reaction_received','reaction_given')), 0)::integer as reaction_pts,
      COALESCE(SUM(pe2.points) FILTER (WHERE pe2.category = 'one_on_one'), 0)::integer as oo_pts
    FROM point_events pe2
    WHERE pe2.created_at >= v_from
    GROUP BY pe2.user_id
  ),
  stk AS (SELECT dls.user_id, dls.current_streak FROM daily_login_streaks dls),
  scored AS (
    SELECT p.user_id, p.full_name, p.nickname, p.avatar_url, t.name as team_name,
      COALESCE(h.pts, 0) as h_pts, COALESCE(th.pts, 0) as th_pts,
      COALESCE(pv.login_pts, 0) as lo_pts, COALESCE(pv.streak_pts, 0) as st_pts,
      COALESCE(pv.chat_pts, 0) as ch_pts, COALESCE(pv.lesson_pts, 0) as le_pts,
      COALESCE(pv.video_pts, 0) as vi_pts, COALESCE(pv.manual_pts, 0) as ma_pts,
      COALESCE(pv.reaction_pts, 0) as re_pts, COALESCE(pv.oo_pts, 0) as oo_pts,
      COALESCE(h.mins, 0) as twm, COALESCE(s.current_streak, 0) as cs,
      (COALESCE(h.pts,0) + COALESCE(th.pts,0) + COALESCE(pv.all_pts,0))::integer as total,
      COALESCE(rl.r, 'rookie') as role_name
    FROM profiles p
    LEFT JOIN teams t ON t.id = p.team_id
    LEFT JOIN hrs h ON h.user_id = p.user_id
    LEFT JOIN thr th ON th.user_id = p.user_id
    LEFT JOIN pe pv ON pv.user_id = p.user_id
    LEFT JOIN stk s ON s.user_id = p.user_id
    LEFT JOIN LATERAL (
      SELECT ur.role::text as r FROM user_roles ur WHERE ur.user_id = p.user_id
      ORDER BY CASE ur.role::text WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 WHEN 'president' THEN 2
        WHEN 'manager' THEN 3 WHEN 'recruiter' THEN 4 ELSE 5 END
      LIMIT 1
    ) rl ON true
    WHERE p.status = 'active' AND p.archived = false
      AND (_vertical IS NULL OR public.is_vertical_member(p.user_id, _vertical))
  )
  SELECT sc.user_id, sc.full_name, sc.nickname, sc.avatar_url, sc.team_name,
    sc.total as total_points, sc.h_pts as hours_points, sc.th_pts as threshold_bonus,
    sc.lo_pts as login_points, sc.st_pts as streak_points, sc.ch_pts as chat_points,
    sc.le_pts as lesson_points, sc.vi_pts as video_points, sc.ma_pts as manual_points,
    sc.re_pts as reaction_points, sc.oo_pts as one_on_one_points,
    sc.twm as time_this_week_minutes, sc.cs as current_streak,
    ROW_NUMBER() OVER (ORDER BY sc.total DESC, sc.full_name ASC)::bigint as rank,
    sc.role_name as role
  FROM scored sc
  ORDER BY sc.total DESC, sc.full_name ASC;
END; $function$;

REVOKE ALL ON FUNCTION public.get_current_leaderboard(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_current_leaderboard(text) TO authenticated, service_role;

DROP FUNCTION IF EXISTS public.get_all_time_leaderboard(integer);
CREATE FUNCTION public.get_all_time_leaderboard(_limit integer DEFAULT 200)
 RETURNS TABLE(user_id uuid, full_name text, nickname text, avatar_url text, team_name text, total_points bigint, current_streak integer, legacy_points bigint, new_hours_points bigint, new_event_points bigint, login_points bigint, streak_points bigint, chat_points bigint, lesson_points bigint, video_points bigint, manual_points bigint, reaction_points bigint, one_on_one_points bigint, threshold_bonus bigint, total_time_minutes bigint, lessons_completed bigint, videos_watched bigint, role text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_start_date date := DATE '2027-01-01';
  v_start timestamptz := public.points_season_start();
BEGIN
  RETURN QUERY
  WITH au AS (
    SELECT p.user_id, p.full_name, p.nickname, p.avatar_url, t.name as team_name,
      COALESCE(rl.r, 'rookie') as role_name
    FROM profiles p LEFT JOIN teams t ON t.id = p.team_id
    LEFT JOIN LATERAL (
      SELECT ur.role::text as r FROM user_roles ur WHERE ur.user_id = p.user_id
      ORDER BY CASE ur.role::text WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 WHEN 'president' THEN 2
        WHEN 'manager' THEN 3 WHEN 'recruiter' THEN 4 ELSE 5 END
      LIMIT 1
    ) rl ON true
    WHERE p.status = 'active' AND p.archived = false
  ),
  hp AS (
    SELECT dtt.user_id, SUM(LEAST(FLOOR(dtt.total_minutes / 60.0) * 120, 600))::bigint as pts,
      SUM(dtt.total_minutes)::bigint as total_mins
    FROM daily_training_time dtt WHERE dtt.date >= v_start_date GROUP BY dtt.user_id
  ),
  tp AS (
    SELECT sub.user_id, SUM(sub.bonus)::bigint as pts FROM (
      SELECT dtt.user_id, CASE WHEN SUM(dtt.total_minutes) >= 900 THEN 2000
        WHEN SUM(dtt.total_minutes) >= 600 THEN 1200 WHEN SUM(dtt.total_minutes) >= 300 THEN 500 ELSE 0 END as bonus
      FROM daily_training_time dtt WHERE dtt.date >= v_start_date GROUP BY dtt.user_id, date_trunc('week', dtt.date)
    ) sub GROUP BY sub.user_id
  ),
  ep AS (
    SELECT pe2.user_id, SUM(pe2.points)::bigint as pts,
      COALESCE(SUM(pe2.points) FILTER (WHERE pe2.category = 'daily_login'), 0)::bigint as login_pts,
      COALESCE(SUM(pe2.points) FILTER (WHERE pe2.category = 'streak'), 0)::bigint as streak_pts,
      COALESCE(SUM(pe2.points) FILTER (WHERE pe2.category = 'chat'), 0)::bigint as chat_pts,
      COALESCE(SUM(pe2.points) FILTER (WHERE pe2.category IN ('lesson','quiz_bonus')), 0)::bigint as lesson_pts,
      COALESCE(SUM(pe2.points) FILTER (WHERE pe2.category = 'video'), 0)::bigint as video_pts,
      COALESCE(SUM(pe2.points) FILTER (WHERE pe2.category = 'manual'), 0)::bigint as manual_pts,
      COALESCE(SUM(pe2.points) FILTER (WHERE pe2.category IN ('reaction_received','reaction_given')), 0)::bigint as reaction_pts,
      COALESCE(SUM(pe2.points) FILTER (WHERE pe2.category = 'one_on_one'), 0)::bigint as oo_pts
    FROM point_events pe2 WHERE pe2.created_at >= v_start GROUP BY pe2.user_id
  ),
  stk AS (SELECT dls.user_id, dls.current_streak FROM daily_login_streaks dls),
  lc AS (SELECT lp.user_id, COUNT(*)::bigint as cnt FROM lesson_progress lp WHERE lp.completed_at IS NOT NULL GROUP BY lp.user_id),
  vw AS (SELECT vp.user_id, COUNT(*)::bigint as cnt FROM video_progress vp WHERE vp.watched = true GROUP BY vp.user_id),
  scored AS (
    SELECT a.user_id, a.full_name, a.nickname, a.avatar_url, a.team_name, a.role_name,
      (COALESCE(h.pts,0) + COALESCE(t2.pts,0) + COALESCE(e.pts,0))::bigint as total,
      COALESCE(s.current_streak, 0)::integer as streak,
      COALESCE(h.pts,0)::bigint as h_pts, COALESCE(e.pts,0)::bigint as e_pts,
      COALESCE(e.login_pts, 0)::bigint as lo_pts, COALESCE(e.streak_pts, 0)::bigint as st_pts,
      COALESCE(e.chat_pts, 0)::bigint as ch_pts, COALESCE(e.lesson_pts, 0)::bigint as le_pts,
      COALESCE(e.video_pts, 0)::bigint as vi_pts, COALESCE(e.manual_pts, 0)::bigint as ma_pts,
      COALESCE(e.reaction_pts, 0)::bigint as re_pts, COALESCE(e.oo_pts, 0)::bigint as oo_pts,
      COALESCE(t2.pts, 0)::bigint as thr_pts,
      COALESCE(h.total_mins, 0)::bigint as t_mins,
      COALESCE(l.cnt, 0)::bigint as l_cnt, COALESCE(v.cnt, 0)::bigint as v_cnt
    FROM au a LEFT JOIN hp h ON h.user_id = a.user_id LEFT JOIN tp t2 ON t2.user_id = a.user_id
    LEFT JOIN ep e ON e.user_id = a.user_id LEFT JOIN stk s ON s.user_id = a.user_id
    LEFT JOIN lc l ON l.user_id = a.user_id LEFT JOIN vw v ON v.user_id = a.user_id
  )
  SELECT sc.user_id, sc.full_name, sc.nickname, sc.avatar_url, sc.team_name,
    sc.total as total_points, sc.streak as current_streak,
    0::bigint as legacy_points, sc.h_pts as new_hours_points, sc.e_pts as new_event_points,
    sc.lo_pts as login_points, sc.st_pts as streak_points, sc.ch_pts as chat_points,
    sc.le_pts as lesson_points, sc.vi_pts as video_points, sc.ma_pts as manual_points,
    sc.re_pts as reaction_points, sc.oo_pts as one_on_one_points, sc.thr_pts as threshold_bonus,
    sc.t_mins as total_time_minutes, sc.l_cnt as lessons_completed, sc.v_cnt as videos_watched,
    sc.role_name as role
  FROM scored sc
  ORDER BY sc.total DESC, sc.full_name ASC LIMIT _limit;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_all_time_leaderboard(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_all_time_leaderboard(integer) TO authenticated, service_role;

-- Day 1 rookie standings: Jan 1 2027 America/Phoenix only, rookies at 0 included.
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
  rk AS (
    SELECT p.user_id, p.full_name, p.nickname, p.avatar_url, t.name as team_name,
      COALESCE(e.pts, 0)::integer as pts
    FROM profiles p
    LEFT JOIN teams t ON t.id = p.team_id
    LEFT JOIN ev e ON e.user_id = p.user_id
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

REVOKE ALL ON FUNCTION public.get_day1_rookie_leaderboard() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_day1_rookie_leaderboard() TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- My points: same sums as the boards; other people's numbers only for leaders.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_my_points_breakdown(_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _uid uuid := _user_id;
  _today date := (NOW() AT TIME ZONE 'America/Phoenix')::date;
  _monday date := date_trunc('week', (NOW() AT TIME ZONE 'America/Phoenix'))::date;
  _start_date date := DATE '2027-01-01';
  _start timestamptz := public.points_season_start();
  _week_start date;
  _week_from timestamptz;
  _caps record; _streak record;
  _time_today integer; _time_week integer; _pts_week_mins integer;
  _weekly_events jsonb; _weekly_hours integer; _weekly_threshold integer;
  _alltime_hours integer; _alltime_threshold integer; _alltime_events integer;
BEGIN
  IF auth.uid() IS NOT NULL AND (_uid IS NULL OR _uid <> auth.uid()) AND NOT public.points_caller_is_leader() THEN
    _uid := auth.uid();
  END IF;
  _week_start := GREATEST(_monday, _start_date);
  _week_from := GREATEST((_monday::timestamp AT TIME ZONE 'America/Phoenix'), _start);

  SELECT * INTO _caps FROM daily_point_caps WHERE daily_point_caps.user_id = _uid AND daily_point_caps.date = _today;
  SELECT dls.current_streak, dls.longest_streak INTO _streak FROM daily_login_streaks dls WHERE dls.user_id = _uid;
  SELECT COALESCE(SUM(total_minutes), 0) INTO _time_today FROM daily_training_time WHERE daily_training_time.user_id = _uid AND daily_training_time.date = _today;
  SELECT COALESCE(SUM(total_minutes), 0) INTO _time_week FROM daily_training_time WHERE daily_training_time.user_id = _uid AND daily_training_time.date >= _monday;
  SELECT COALESCE(SUM(total_minutes), 0) INTO _pts_week_mins FROM daily_training_time WHERE daily_training_time.user_id = _uid AND daily_training_time.date >= _week_start;
  SELECT COALESCE(SUM(LEAST(FLOOR(total_minutes / 60.0) * 120, 600)), 0)::integer INTO _weekly_hours FROM daily_training_time WHERE daily_training_time.user_id = _uid AND daily_training_time.date >= _week_start;
  _weekly_threshold := CASE WHEN _pts_week_mins >= 900 THEN 2000 WHEN _pts_week_mins >= 600 THEN 1200 WHEN _pts_week_mins >= 300 THEN 500 ELSE 0 END;
  SELECT COALESCE(jsonb_object_agg(category, total), '{}') INTO _weekly_events FROM (
    SELECT pe.category, SUM(pe.points)::integer as total FROM point_events pe
    WHERE pe.user_id = _uid AND pe.created_at >= _week_from
    GROUP BY pe.category
  ) sub;
  SELECT COALESCE(SUM(LEAST(FLOOR(total_minutes / 60.0) * 120, 600)), 0)::integer INTO _alltime_hours FROM daily_training_time WHERE daily_training_time.user_id = _uid AND daily_training_time.date >= _start_date;
  SELECT COALESCE(SUM(sub.bonus), 0)::integer INTO _alltime_threshold FROM (
    SELECT CASE WHEN SUM(total_minutes) >= 900 THEN 2000 WHEN SUM(total_minutes) >= 600 THEN 1200 WHEN SUM(total_minutes) >= 300 THEN 500 ELSE 0 END as bonus
    FROM daily_training_time WHERE daily_training_time.user_id = _uid AND daily_training_time.date >= _start_date GROUP BY date_trunc('week', daily_training_time.date)
  ) sub;
  SELECT COALESCE(SUM(points), 0)::integer INTO _alltime_events FROM point_events WHERE point_events.user_id = _uid AND point_events.created_at >= _start;

  RETURN jsonb_build_object(
    'weekly_events', _weekly_events,
    'weekly_hours_points', _weekly_hours,
    'weekly_threshold_bonus', _weekly_threshold,
    'weekly_total', _weekly_hours + _weekly_threshold + COALESCE((SELECT SUM(value::integer) FROM jsonb_each_text(_weekly_events)), 0)::integer,
    'all_time_total', _alltime_hours + _alltime_threshold + _alltime_events,
    'legacy_points', 0,
    'points_started', (now() >= _start),
    'caps_today', jsonb_build_object(
      'hours', jsonb_build_object('earned', LEAST(FLOOR(_time_today / 60.0) * 120, 600)::integer, 'max', 600),
      'chat', jsonb_build_object('earned', COALESCE(_caps.chat_points, 0), 'max', 400),
      'lesson', jsonb_build_object('earned', COALESCE(_caps.lesson_points, 0), 'max', 300),
      'video', jsonb_build_object('earned', COALESCE(_caps.video_points, 0), 'max', 200),
      'manual', jsonb_build_object('earned', COALESCE(_caps.manual_points, 0), 'max', 300)
    ),
    'time_today_minutes', _time_today,
    'time_week_minutes', _time_week,
    'current_streak', COALESCE(_streak.current_streak, 0),
    'longest_streak', COALESCE(_streak.longest_streak, 0),
    'next_threshold', jsonb_build_object(
      'target_minutes', CASE WHEN _time_week < 300 THEN 300 WHEN _time_week < 600 THEN 600 WHEN _time_week < 900 THEN 900 ELSE NULL END,
      'bonus', CASE WHEN _time_week < 300 THEN 500 WHEN _time_week < 600 THEN 1200 WHEN _time_week < 900 THEN 2000 ELSE 0 END,
      'remaining_minutes', CASE WHEN _time_week < 300 THEN 300 - _time_week WHEN _time_week < 600 THEN 600 - _time_week WHEN _time_week < 900 THEN 900 - _time_week ELSE 0 END
    )
  );
END; $function$;

-- ---------------------------------------------------------------------------
-- Chat points, daily challenge and the home snapshot: AZ time, identity checks, live weekly total.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.award_chat_message_points(_user_id uuid, _content text, _message_id text DEFAULT NULL::text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _today date := (NOW() AT TIME ZONE 'America/Phoenix')::date;
  _now timestamptz := now();
  _msg_count integer; _hour_start timestamptz;
BEGIN
  IF NOT public.points_caller_is(_user_id) THEN
    RAISE EXCEPTION 'Not allowed to act for another user' USING ERRCODE = '42501';
  END IF;
  IF length(trim(_content)) < 10 THEN RETURN 0; END IF;
  IF EXISTS (SELECT 1 FROM point_events WHERE user_id = _user_id AND category = 'chat'
    AND metadata->>'content_hash' = md5(_content) AND created_at > _now - interval '5 minutes') THEN RETURN 0; END IF;
  INSERT INTO daily_point_caps (user_id, date) VALUES (_user_id, _today) ON CONFLICT (user_id, date) DO NOTHING;
  SELECT chat_messages_counted_this_hour, chat_hour_window_start INTO _msg_count, _hour_start
  FROM daily_point_caps WHERE daily_point_caps.user_id = _user_id AND daily_point_caps.date = _today;
  IF _hour_start IS NULL OR _now - _hour_start > interval '1 hour' THEN
    UPDATE daily_point_caps SET chat_messages_counted_this_hour = 0, chat_hour_window_start = _now
    WHERE daily_point_caps.user_id = _user_id AND daily_point_caps.date = _today;
    _msg_count := 0;
  END IF;
  IF COALESCE(_msg_count, 0) >= 13 THEN RETURN 0; END IF;
  UPDATE daily_point_caps SET chat_messages_counted_this_hour = COALESCE(chat_messages_counted_this_hour, 0) + 1
  WHERE daily_point_caps.user_id = _user_id AND daily_point_caps.date = _today;
  RETURN public.award_points_v2(_user_id, 'chat', 15, jsonb_build_object('content_hash', md5(_content), 'message_id', _message_id));
END; $function$;

CREATE OR REPLACE FUNCTION public.get_daily_challenge(_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _today date := (NOW() AT TIME ZONE 'America/Phoenix')::date;
  _challenge daily_challenges%ROWTYPE;
  _time_today integer;
  _chat_today integer;
  _lessons_today integer;
  _all_complete boolean;
BEGIN
  IF NOT public.points_caller_is(_user_id) THEN
    RAISE EXCEPTION 'Not allowed to act for another user' USING ERRCODE = '42501';
  END IF;
  -- Upsert challenge for today
  INSERT INTO daily_challenges (user_id, challenge_date)
  VALUES (_user_id, _today)
  ON CONFLICT (user_id, challenge_date) DO NOTHING;

  -- Get current progress from real data
  SELECT COALESCE(SUM(total_minutes), 0) INTO _time_today
  FROM daily_training_time WHERE user_id = _user_id AND date = _today;

  SELECT COUNT(*)::integer INTO _chat_today
  FROM point_events WHERE user_id = _user_id AND category = 'chat'
    AND created_at >= (_today::timestamp AT TIME ZONE 'America/Phoenix')
    AND created_at < ((_today + 1)::timestamp AT TIME ZONE 'America/Phoenix');

  SELECT COUNT(*)::integer INTO _lessons_today
  FROM point_events WHERE user_id = _user_id AND category = 'lesson'
    AND created_at >= (_today::timestamp AT TIME ZONE 'America/Phoenix')
    AND created_at < ((_today + 1)::timestamp AT TIME ZONE 'America/Phoenix');

  -- Update current values
  UPDATE daily_challenges SET
    train_minutes_current = _time_today,
    chat_messages_current = _chat_today,
    lessons_current = _lessons_today,
    updated_at = now()
  WHERE user_id = _user_id AND challenge_date = _today
  RETURNING * INTO _challenge;

  -- Check if all complete and award bonus
  _all_complete := (_time_today >= _challenge.train_minutes_target 
    AND _chat_today >= _challenge.chat_messages_target 
    AND _lessons_today >= _challenge.lessons_target);

  IF _all_complete AND NOT _challenge.bonus_awarded THEN
    UPDATE daily_challenges SET bonus_awarded = true WHERE id = _challenge.id;
    PERFORM award_points_v2(_user_id, 'daily_challenge', _challenge.bonus_points, 
      jsonb_build_object('date', _today));
  END IF;

  RETURN jsonb_build_object(
    'challenge_date', _today,
    'objectives', jsonb_build_array(
      jsonb_build_object('type', 'training', 'label', 'Train ' || (_challenge.train_minutes_target / 60) || ' hours', 
        'current', _time_today, 'target', _challenge.train_minutes_target, 
        'complete', _time_today >= _challenge.train_minutes_target),
      jsonb_build_object('type', 'chat', 'label', 'Send ' || _challenge.chat_messages_target || ' chat messages',
        'current', _chat_today, 'target', _challenge.chat_messages_target,
        'complete', _chat_today >= _challenge.chat_messages_target),
      jsonb_build_object('type', 'lessons', 'label', 'Complete ' || _challenge.lessons_target || ' lessons',
        'current', _lessons_today, 'target', _challenge.lessons_target,
        'complete', _lessons_today >= _challenge.lessons_target)
    ),
    'bonus_points', _challenge.bonus_points,
    'bonus_awarded', _all_complete OR _challenge.bonus_awarded,
    'all_complete', _all_complete OR _challenge.bonus_awarded
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_home_snapshot()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  uid uuid := auth.uid();
  is_staff boolean;
  is_admin boolean;
  today_start timestamptz;
  today_end timestamptz;
  events_today int := 0;
  next_event jsonb := NULL;
  unclaimed int := 0;
  at_risk jsonb := NULL;
  next_lesson jsonb := NULL;
  week_points int := 0;
  team_signs int := 0;
  active_today int := 0;
  stale_reps int := 0;
  pending_queue int := 0;
  wk date;
BEGIN
  IF uid IS NULL THEN RETURN '{}'::jsonb; END IF;

  is_staff := has_role(uid,'manager') OR has_role(uid,'admin') OR has_role(uid,'owner');
  is_admin := has_role(uid,'admin') OR has_role(uid,'owner');
  today_start := date_trunc('day', now());
  today_end := today_start + interval '1 day';

  SELECT count(*)::int INTO events_today
  FROM calendar_events e
  WHERE e.event_date >= today_start AND e.event_date < today_end
    AND (e.is_team_wide OR e.created_by = uid OR e.manager_id = uid
         OR EXISTS (SELECT 1 FROM calendar_event_assignees a WHERE a.event_id = e.id AND a.user_id = uid));

  SELECT jsonb_build_object('title', e.title, 'event_date', e.event_date, 'event_type', e.event_type)
  INTO next_event
  FROM calendar_events e
  WHERE e.event_date >= now() AND e.event_date < today_end
    AND (e.is_team_wide OR e.created_by = uid OR e.manager_id = uid
         OR EXISTS (SELECT 1 FROM calendar_event_assignees a WHERE a.event_id = e.id AND a.user_id = uid))
  ORDER BY e.event_date ASC LIMIT 1;

  SELECT count(*)::int INTO unclaimed
  FROM recruiting_leads WHERE status = 'New' AND claimed_by IS NULL;

  SELECT jsonb_build_object(
           'first_name', l.first_name,
           'hours_left', GREATEST(0, round(extract(epoch FROM (COALESCE(l.last_activity_at, l.claimed_at) + interval '48 hours' - now()))/3600.0, 1))
         )
  INTO at_risk
  FROM recruiting_leads l
  WHERE public.has_role(auth.uid(), 'owner') AND l.claimed_by = uid
    AND l.status IN ('Claimed','Contacted')
    AND COALESCE(l.ref_code,'') <> 'pipeline-import'
    AND COALESCE(l.last_activity_at, l.claimed_at) < now() - interval '40 hours'
  ORDER BY COALESCE(l.last_activity_at, l.claimed_at) ASC LIMIT 1;

  SELECT jsonb_build_object('lesson_id', l.id, 'title', l.title, 'course_slug', c.slug, 'module_title', m.title)
  INTO next_lesson
  FROM training_lessons l
  JOIN training_modules m ON m.id = l.module_id
  JOIN training_courses c ON c.id = m.course_id
  WHERE l.is_active IS NOT FALSE AND m.is_active IS NOT FALSE AND c.is_active IS NOT FALSE
    AND (c.target_role IS NULL OR c.target_role = 'rookie')
    AND NOT EXISTS (
      SELECT 1 FROM lesson_progress p
      WHERE p.user_id = uid AND p.lesson_id = l.id AND p.completed_at IS NOT NULL
    )
  ORDER BY c.display_order, m.display_order, l.display_order
  LIMIT 1;

  wk := (date_trunc('week', (now() AT TIME ZONE 'America/Phoenix'))::date);
  week_points := COALESCE((public.get_my_points_breakdown(uid)->>'weekly_total')::int, 0);

  SELECT count(*)::int INTO team_signs
  FROM recruiting_leads
  WHERE status = 'Signed' AND COALESCE(last_activity_at, created_at) >= wk;

  IF is_staff THEN
    SELECT count(*)::int INTO active_today
    FROM profiles WHERE archived = false AND last_active_at >= today_start;

    SELECT count(*)::int INTO stale_reps
    FROM profiles
    WHERE archived = false AND status IN ('active','contract_signed','onboarded','info_added')
      AND (last_active_at IS NULL OR last_active_at < now() - interval '48 hours');
  END IF;

  IF is_admin THEN
    SELECT count(*)::int INTO pending_queue
    FROM pitch_approval_requests WHERE status = 'pending';
  END IF;

  RETURN jsonb_build_object(
    'events_today', events_today,
    'next_event', next_event,
    'unclaimed_leads', unclaimed,
    'lead_at_risk', at_risk,
    'next_lesson', next_lesson,
    'week_points', week_points,
    'team_signs', team_signs,
    'is_staff', is_staff,
    'is_admin', is_admin,
    'team_active_today', active_today,
    'team_stale_48h', stale_reps,
    'pending_queue', pending_queue
  );
END;
$function$;
