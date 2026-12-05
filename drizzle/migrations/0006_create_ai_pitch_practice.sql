CREATE TABLE public.pitch_steps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  step_key text UNIQUE NOT NULL,
  display_order integer NOT NULL,
  section text NOT NULL CHECK (section IN ('intro', 'fresh', 'switchover', 'close', 'backyard', 'objections')),
  title text NOT NULL,
  script_md text,
  coaching_md text,
  source_note text,
  is_gated boolean NOT NULL DEFAULT true,
  pass_score integer NOT NULL DEFAULT 80,
  is_active boolean NOT NULL DEFAULT true,
  vertical text NOT NULL DEFAULT 'Pest',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.pitch_steps TO authenticated;
GRANT ALL ON public.pitch_steps TO service_role;

ALTER TABLE public.pitch_steps ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users read active pitch steps"
ON public.pitch_steps FOR SELECT TO authenticated
USING (is_active = true);

CREATE POLICY "Admins and owners insert pitch steps"
ON public.pitch_steps FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'));

CREATE POLICY "Admins and owners update pitch steps"
ON public.pitch_steps FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'))
WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'));

CREATE TRIGGER update_pitch_steps_updated_at
BEFORE UPDATE ON public.pitch_steps
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.pitch_step_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  step_id uuid NOT NULL REFERENCES public.pitch_steps(id),
  storage_path text NOT NULL,
  media_kind text NOT NULL CHECK (media_kind IN ('audio', 'video')),
  duration_seconds integer,
  transcript text,
  score integer,
  passed boolean NOT NULL DEFAULT false,
  feedback text,
  missed text[],
  model text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX pitch_step_attempts_user_step_idx ON public.pitch_step_attempts (user_id, step_id);

GRANT SELECT ON public.pitch_step_attempts TO authenticated;
GRANT ALL ON public.pitch_step_attempts TO service_role;

ALTER TABLE public.pitch_step_attempts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own pitch attempts"
ON public.pitch_step_attempts FOR SELECT TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Managers read downline pitch attempts"
ON public.pitch_step_attempts FOR SELECT TO authenticated
USING (public.is_in_my_downline(user_id));

CREATE POLICY "Admins and owners read all pitch attempts"
ON public.pitch_step_attempts FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'));

CREATE OR REPLACE FUNCTION public.pitch_track_complete(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT NOT EXISTS (
    SELECT 1
    FROM public.pitch_steps AS step
    WHERE step.is_active = true
      AND step.is_gated = true
      AND step.script_md IS NOT NULL
      AND NOT EXISTS (
        SELECT 1
        FROM public.pitch_step_attempts AS attempt
        WHERE attempt.step_id = step.id
          AND attempt.user_id = _user_id
          AND attempt.passed = true
      )
  );
$$;

REVOKE EXECUTE ON FUNCTION public.pitch_track_complete(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pitch_track_complete(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.my_pitch_progress()
RETURNS TABLE(step_id uuid, passed boolean, best_score integer, attempts integer, last_feedback text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    step.id,
    COALESCE(BOOL_OR(attempt.passed), false) AS passed,
    MAX(attempt.score) AS best_score,
    COUNT(attempt.id)::integer AS attempts,
    latest.feedback AS last_feedback
  FROM public.pitch_steps AS step
  LEFT JOIN public.pitch_step_attempts AS attempt
    ON attempt.step_id = step.id
   AND attempt.user_id = auth.uid()
  LEFT JOIN LATERAL (
    SELECT recent.feedback
    FROM public.pitch_step_attempts AS recent
    WHERE recent.step_id = step.id
      AND recent.user_id = auth.uid()
    ORDER BY recent.created_at DESC
    LIMIT 1
  ) AS latest ON true
  WHERE step.is_active = true
  GROUP BY step.id, latest.feedback;
$$;

REVOKE EXECUTE ON FUNCTION public.my_pitch_progress() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_pitch_progress() TO authenticated;

CREATE POLICY "Users upload own pitch practice files"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'pitch-practice'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "Users read own pitch practice files"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'pitch-practice'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "Managers read downline pitch practice files"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'pitch-practice'
  AND public.is_in_my_downline(((storage.foldername(name))[1])::uuid)
);

CREATE POLICY "Admins and owners read all pitch practice files"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'pitch-practice'
  AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'))
);