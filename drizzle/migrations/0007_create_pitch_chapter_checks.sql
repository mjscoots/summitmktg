CREATE TABLE public.pitch_chapter_checks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  chapter smallint NOT NULL CHECK (chapter BETWEEN 1 AND 7),
  score integer NOT NULL CHECK (score BETWEEN 0 AND 100),
  passed boolean NOT NULL,
  feedback text[] NOT NULL DEFAULT '{}',
  missed text[] NOT NULL DEFAULT '{}',
  transcript text,
  storage_path text NOT NULL,
  duration_seconds integer,
  model text NOT NULL,
  is_test boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX pitch_chapter_checks_user_chapter_created_idx
  ON public.pitch_chapter_checks (user_id, chapter, created_at DESC);

GRANT SELECT ON public.pitch_chapter_checks TO authenticated;
GRANT ALL ON public.pitch_chapter_checks TO service_role;

ALTER TABLE public.pitch_chapter_checks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own chapter checks"
ON public.pitch_chapter_checks FOR SELECT TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Managers read downline chapter checks"
ON public.pitch_chapter_checks FOR SELECT TO authenticated
USING (public.is_in_my_downline(user_id));

CREATE POLICY "Admins and owners read all chapter checks"
ON public.pitch_chapter_checks FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'));