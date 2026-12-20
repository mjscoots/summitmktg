DROP POLICY IF EXISTS "Authenticated users can view reactions" ON public.chat_reactions;

CREATE POLICY "Members can view reactions in rooms they can read"
  ON public.chat_reactions
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.chat_messages m
      WHERE m.id = chat_reactions.message_id
        AND public.can_read_channel(m.channel, auth.uid())
    )
  );

DROP POLICY IF EXISTS "Authenticated users can view read receipts" ON public.chat_read_receipts;

CREATE POLICY "Members can view read receipts in rooms they can read"
  ON public.chat_read_receipts
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.chat_messages m
      WHERE m.id = chat_read_receipts.message_id
        AND public.can_read_channel(m.channel, auth.uid())
    )
  );

DROP POLICY IF EXISTS "Authenticated users can view teams" ON public.teams;

CREATE POLICY "Users can view their own team; managers can view teams"
  ON public.teams
  FOR SELECT
  TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'owner'::app_role)
    OR public.has_role(auth.uid(), 'manager'::app_role)
    OR public.is_effective_manager(auth.uid())
    OR leader_id = auth.uid()
    OR public.can_manage_pillar(auth.uid(), id)
    OR id = (
      SELECT p.team_id
      FROM public.profiles p
      WHERE p.user_id = auth.uid()
      LIMIT 1
    )
  );
