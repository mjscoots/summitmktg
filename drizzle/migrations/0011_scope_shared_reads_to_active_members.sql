CREATE OR REPLACE FUNCTION public.is_active_member(_uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT _uid IS NOT NULL
    AND _uid = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.user_id = _uid
        AND p.archived = false
        AND coalesce(p.status::text, '') <> 'nlc'
    );
$$;

REVOKE EXECUTE ON FUNCTION public.is_active_member(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_active_member(uuid) TO authenticated, service_role;

DROP POLICY "Signed-in users read weekly awards" ON public.weekly_awards;
CREATE POLICY "Active members read weekly awards" ON public.weekly_awards
  FOR SELECT TO authenticated
  USING ((SELECT public.is_active_member((SELECT auth.uid()))));

DROP POLICY "Authenticated can read regions" ON public.regions;
CREATE POLICY "Active members read regions" ON public.regions
  FOR SELECT TO authenticated
  USING ((SELECT public.is_active_member((SELECT auth.uid()))));

DROP POLICY "offices_read_authenticated" ON public.offices;
CREATE POLICY "offices_read_active_members" ON public.offices
  FOR SELECT TO authenticated
  USING ((SELECT public.is_active_member((SELECT auth.uid()))));

DROP POLICY "questions readable" ON public.home_questions;
CREATE POLICY "questions readable by active members" ON public.home_questions
  FOR SELECT TO authenticated
  USING ((SELECT public.is_active_member((SELECT auth.uid()))));

DROP POLICY "Members read timeline" ON public.recruiting_timeline;
CREATE POLICY "Active members read timeline" ON public.recruiting_timeline
  FOR SELECT TO authenticated
  USING ((SELECT public.is_active_member((SELECT auth.uid()))));

DROP POLICY "Members read faq" ON public.recruiting_faq;
CREATE POLICY "Active members read faq" ON public.recruiting_faq
  FOR SELECT TO authenticated
  USING ((SELECT public.is_active_member((SELECT auth.uid()))));

DROP POLICY "verticals readable by signed in users" ON public.verticals;
CREATE POLICY "verticals readable by active members" ON public.verticals
  FOR SELECT TO authenticated
  USING ((SELECT public.is_active_member((SELECT auth.uid()))));

DROP POLICY "onboarding_days_read" ON public.onboarding_days;
CREATE POLICY "onboarding_days_read_active_members" ON public.onboarding_days
  FOR SELECT TO authenticated
  USING ((SELECT public.is_active_member((SELECT auth.uid()))));

DROP POLICY "user_badges_read" ON public.user_badges;
CREATE POLICY "user_badges_read_active_members" ON public.user_badges
  FOR SELECT TO authenticated
  USING ((SELECT public.is_active_member((SELECT auth.uid()))));

DROP POLICY "Authenticated users can view announcements" ON public.announcements;
CREATE POLICY "Active members can view announcements" ON public.announcements
  FOR SELECT TO authenticated
  USING ((SELECT public.is_active_member((SELECT auth.uid()))));

DROP POLICY "seasons_read" ON public.seasons;
CREATE POLICY "seasons_read_active_members" ON public.seasons
  FOR SELECT TO authenticated
  USING ((SELECT public.is_active_member((SELECT auth.uid()))));

DROP POLICY "Signed-in users can view team resources" ON public.team_resources;
CREATE POLICY "Active members can view team resources" ON public.team_resources
  FOR SELECT TO authenticated
  USING ((SELECT public.is_active_member((SELECT auth.uid()))));

DROP POLICY "Authenticated users can read content versions" ON public.training_content_versions;
CREATE POLICY "Admins and owner read content versions" ON public.training_content_versions
  FOR SELECT TO authenticated
  USING (
    (SELECT public.has_role((SELECT auth.uid()), 'admin'::app_role))
    OR (SELECT public.has_role((SELECT auth.uid()), 'owner'::app_role))
  );

DROP POLICY "Signed in can read fiber editors" ON public.fiber_editors;
CREATE POLICY "Fiber editors read own entry" ON public.fiber_editors
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

DROP POLICY "Authenticated users can view training videos" ON storage.objects;
CREATE POLICY "Active members can view training videos" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'training-videos'
    AND (SELECT public.is_active_member((SELECT auth.uid())))
  );