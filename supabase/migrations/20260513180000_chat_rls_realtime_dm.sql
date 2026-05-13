-- Run against your Supabase project (CLI: supabase db push, or SQL Editor).
-- Aligns RLS with rooms / participants / messages / profiles and adds DM helper.

-- ---------------------------------------------------------------------------
-- Realtime: add messages if not already in supabase_realtime publication
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE messages;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- DM: single function avoids awkward multi-step RLS for new rooms
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_or_create_dm(other_user uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  me uuid := auth.uid();
  rid uuid;
BEGIN
  IF me IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF other_user IS NULL OR other_user = me THEN
    RAISE EXCEPTION 'Invalid peer';
  END IF;

  SELECT r.id INTO rid
  FROM public.rooms r
  WHERE r.is_group = false
    AND EXISTS (
      SELECT 1 FROM public.participants p
      WHERE p.room_id = r.id AND p.user_id = me
    )
    AND EXISTS (
      SELECT 1 FROM public.participants p
      WHERE p.room_id = r.id AND p.user_id = other_user
    )
  LIMIT 1;

  IF rid IS NOT NULL THEN
    RETURN rid;
  END IF;

  INSERT INTO public.rooms (is_group, name)
  VALUES (false, null)
  RETURNING id INTO rid;

  INSERT INTO public.participants (room_id, user_id) VALUES
    (rid, me),
    (rid, other_user);

  RETURN rid;
END;
$$;

REVOKE ALL ON FUNCTION public.get_or_create_dm(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_or_create_dm(uuid) TO authenticated;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

-- profiles: enable if not already (no-op if duplicate)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Drop policies we replace (names from your earlier experiments + ours)
DROP POLICY IF EXISTS "Users can view messages in their rooms" ON public.messages;
DROP POLICY IF EXISTS "Users can only read messages in their joined rooms" ON public.messages;
DROP POLICY IF EXISTS messages_select_for_room_members ON public.messages;
DROP POLICY IF EXISTS messages_insert_for_room_members ON public.messages;
DROP POLICY IF EXISTS rooms_select_for_members ON public.rooms;
DROP POLICY IF EXISTS rooms_insert_authenticated ON public.rooms;
DROP POLICY IF EXISTS participants_select_for_members ON public.participants;
DROP POLICY IF EXISTS participants_insert_if_member_or_self ON public.participants;
DROP POLICY IF EXISTS profiles_select_authenticated ON public.profiles;
DROP POLICY IF EXISTS profiles_insert_own ON public.profiles;
DROP POLICY IF EXISTS profiles_update_own ON public.profiles;

CREATE POLICY messages_select_for_room_members
  ON public.messages FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.participants p
      WHERE p.room_id = messages.room_id
        AND p.user_id = auth.uid()
    )
  );

CREATE POLICY messages_insert_for_room_members
  ON public.messages FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.participants p
      WHERE p.room_id = messages.room_id
        AND p.user_id = auth.uid()
    )
  );

CREATE POLICY rooms_select_for_members
  ON public.rooms FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.participants p
      WHERE p.room_id = rooms.id
        AND p.user_id = auth.uid()
    )
  );

CREATE POLICY rooms_insert_authenticated
  ON public.rooms FOR INSERT TO authenticated
  WITH CHECK (true);

CREATE POLICY participants_select_for_members
  ON public.participants FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.participants p
      WHERE p.room_id = participants.room_id
        AND p.user_id = auth.uid()
    )
  );

-- First row: add yourself. Next rows: you are already a member (e.g. other DM user).
CREATE POLICY participants_insert_if_member_or_self
  ON public.participants FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.participants p
      WHERE p.room_id = participants.room_id
        AND p.user_id = auth.uid()
    )
  );

CREATE POLICY profiles_select_authenticated
  ON public.profiles FOR SELECT TO authenticated
  USING (true);

CREATE POLICY profiles_insert_own
  ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = id);

CREATE POLICY profiles_update_own
  ON public.profiles FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);
