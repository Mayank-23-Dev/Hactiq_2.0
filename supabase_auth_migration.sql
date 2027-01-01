-- ==============================================================================
-- Migration: Switch from spoofable x-user-id header to verified Supabase Auth
-- Run in Supabase SQL Editor AFTER enabling Email / Google providers in Auth.
-- Also ensures columns."order" exists to fix get_public_board_view().
-- ==============================================================================

-- 1. Fix missing "order" column on columns table (if not already present)
ALTER TABLE public.columns
  ADD COLUMN IF NOT EXISTS "order" INTEGER NOT NULL DEFAULT 0;

-- 2. Harden get_current_user_id() to trust ONLY verified Supabase Auth JWTs
CREATE OR REPLACE FUNCTION public.get_current_user_id()
RETURNS TEXT AS $$
BEGIN
  RETURN COALESCE(auth.uid()::text, nullif(auth.jwt() ->> 'sub', ''), '');
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- 3. Tighten join_board_by_invite so callers can only join as themselves
CREATE OR REPLACE FUNCTION public.join_board_by_invite(
    invite_code_param TEXT,
    member_user_id TEXT,
    member_email TEXT
)
RETURNS JSONB SECURITY DEFINER AS $$
DECLARE
    found_board RECORD;
    assigned_role TEXT;
    caller_uid TEXT;
BEGIN
    caller_uid := public.get_current_user_id();
    IF caller_uid = '' OR caller_uid <> member_user_id THEN
        RETURN jsonb_build_object('success', false, 'error', 'Unauthorized');
    END IF;

    SELECT id, name, user_id, invite_role INTO found_board
    FROM public.boards
    WHERE invite_code = invite_code_param;

    IF found_board IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Invalid or expired invite link');
    END IF;

    IF found_board.user_id = caller_uid THEN
        RETURN jsonb_build_object('success', true, 'board_id', found_board.id);
    END IF;

    assigned_role := COALESCE(found_board.invite_role, 'editor');

    INSERT INTO public.board_members (board_id, user_id, email, role, status, invited_by)
    VALUES (found_board.id, caller_uid, member_email, assigned_role, 'accepted', found_board.user_id)
    ON CONFLICT (board_id, user_id)
    DO UPDATE SET role = EXCLUDED.role, status = 'accepted';

    RETURN jsonb_build_object('success', true, 'board_id', found_board.id, 'role', assigned_role);
END;
$$ LANGUAGE plpgsql;

REVOKE EXECUTE ON FUNCTION public.join_board_by_invite(TEXT, TEXT, TEXT) FROM anon;
GRANT EXECUTE ON FUNCTION public.join_board_by_invite(TEXT, TEXT, TEXT) TO authenticated, service_role;

-- 4. Lock down push_subscriptions (optional if still present; desktop uses native OS notifications)
DROP TABLE IF EXISTS public.push_subscriptions;
