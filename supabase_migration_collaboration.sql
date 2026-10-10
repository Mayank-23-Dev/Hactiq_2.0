-- ==============================================================================
-- Migration: Multi-User Collaboration, Invite Links, Task Comments & Template Deadlines
-- Paste this script into your Supabase SQL Editor and run it.
-- ==============================================================================

-- 1. Enhance Boards table with invite links, public view-only sharing, and owner info
ALTER TABLE public.boards 
  ADD COLUMN IF NOT EXISTS invite_code TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS invite_role TEXT DEFAULT 'editor',
  ADD COLUMN IF NOT EXISTS public_view_enabled BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS public_share_code TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS owner_name TEXT,
  ADD COLUMN IF NOT EXISTS owner_email TEXT,
  ADD COLUMN IF NOT EXISTS owner_avatar TEXT;

-- Generate random invite code and public share code for any existing boards that do not have them
UPDATE public.boards 
SET invite_code = 'inv_' || substr(md5(random()::text || id), 1, 10)
WHERE invite_code IS NULL;

UPDATE public.boards 
SET public_share_code = 'view_' || substr(md5(random()::text || id), 1, 10)
WHERE public_share_code IS NULL;

-- Backfill owner details for existing boards from profiles table
UPDATE public.boards b
SET 
  owner_name = COALESCE(p.name, 'User'),
  owner_email = p.email,
  owner_avatar = COALESCE(p.avatar, 'U')
FROM public.profiles p
WHERE b.user_id = p.id AND (b.owner_name IS NULL OR b.owner_name = '');

-- 2. Create Board Members table for team collaboration
CREATE TABLE IF NOT EXISTS public.board_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    board_id TEXT NOT NULL REFERENCES public.boards(id) ON DELETE CASCADE,
    user_id TEXT REFERENCES public.profiles(id) ON DELETE CASCADE,
    email TEXT,
    role TEXT NOT NULL DEFAULT 'editor', -- 'editor' or 'viewer'
    status TEXT NOT NULL DEFAULT 'accepted',
    invited_by TEXT REFERENCES public.profiles(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE (board_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_board_members_board ON public.board_members(board_id);
CREATE INDEX IF NOT EXISTS idx_board_members_user ON public.board_members(user_id);

-- 3. Create Task Comments table for discussions
CREATE TABLE IF NOT EXISTS public.task_comments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id TEXT NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    comment_text TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_task_comments_task ON public.task_comments(task_id);
CREATE INDEX IF NOT EXISTS idx_task_comments_user ON public.task_comments(user_id);

-- 4. Enhance Goal Templates table with due_date and share_code
ALTER TABLE public.goal_templates 
  ADD COLUMN IF NOT EXISTS due_date TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS share_code TEXT UNIQUE;

UPDATE public.goal_templates 
SET share_code = 'tpl_' || substr(md5(random()::text || id), 1, 10)
WHERE share_code IS NULL;

-- 5. Helper security functions for Board Membership
CREATE OR REPLACE FUNCTION public.can_access_board(b_id TEXT)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.boards 
    WHERE boards.id = b_id 
      AND (
        boards.user_id = get_current_user_id()
        OR EXISTS (
          SELECT 1 FROM public.board_members 
          WHERE board_members.board_id = b_id 
            AND board_members.user_id = get_current_user_id()
        )
      )
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.can_edit_board(b_id TEXT)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.boards 
    WHERE boards.id = b_id 
      AND (
        boards.user_id = get_current_user_id()
        OR EXISTS (
          SELECT 1 FROM public.board_members 
          WHERE board_members.board_id = b_id 
            AND board_members.user_id = get_current_user_id()
            AND board_members.role = 'editor'
        )
      )
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 6. Update Row Level Security (RLS) Policies

-- Enable RLS
ALTER TABLE public.board_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_comments ENABLE ROW LEVEL SECURITY;

-- Drop old policies to replace with collaborative ones
DROP POLICY IF EXISTS "Users can manage their own boards" ON public.boards;
DROP POLICY IF EXISTS "Users can view boards they own or are members of" ON public.boards;
DROP POLICY IF EXISTS "Users can insert their own boards" ON public.boards;
DROP POLICY IF EXISTS "Users can update their own boards or as editor" ON public.boards;
DROP POLICY IF EXISTS "Users can delete their own boards" ON public.boards;

CREATE POLICY "Users can view boards they own or are members of" ON public.boards
    FOR SELECT USING (
        user_id = get_current_user_id() 
        OR can_access_board(id)
    );

CREATE POLICY "Users can insert their own boards" ON public.boards
    FOR INSERT WITH CHECK (user_id = get_current_user_id());

CREATE POLICY "Users can update their own boards or as editor" ON public.boards
    FOR UPDATE USING (user_id = get_current_user_id() OR can_edit_board(id));

CREATE POLICY "Users can delete their own boards" ON public.boards
    FOR DELETE USING (user_id = get_current_user_id());

-- Columns policies
DROP POLICY IF EXISTS "Users can manage columns of their boards" ON public.columns;
DROP POLICY IF EXISTS "Users can view columns of accessible boards" ON public.columns;
DROP POLICY IF EXISTS "Users can edit columns of editable boards" ON public.columns;

CREATE POLICY "Users can view columns of accessible boards" ON public.columns
    FOR SELECT USING (can_access_board(board_id));

CREATE POLICY "Users can edit columns of editable boards" ON public.columns
    FOR ALL USING (can_edit_board(board_id)) WITH CHECK (can_edit_board(board_id));

-- Tasks policies
DROP POLICY IF EXISTS "Users can manage tasks of their boards" ON public.tasks;
DROP POLICY IF EXISTS "Users can view tasks of accessible boards" ON public.tasks;
DROP POLICY IF EXISTS "Users can edit tasks of editable boards" ON public.tasks;

CREATE POLICY "Users can view tasks of accessible boards" ON public.tasks
    FOR SELECT USING (can_access_board(board_id));

CREATE POLICY "Users can edit tasks of editable boards" ON public.tasks
    FOR ALL USING (can_edit_board(board_id)) WITH CHECK (can_edit_board(board_id));

-- Board members policies
DROP POLICY IF EXISTS "Users can view board members of accessible boards" ON public.board_members;
DROP POLICY IF EXISTS "Users can join board or owner can manage members" ON public.board_members;

CREATE POLICY "Users can view board members of accessible boards" ON public.board_members
    FOR SELECT USING (can_access_board(board_id) OR user_id = get_current_user_id());

CREATE POLICY "Users can join board or owner can manage members" ON public.board_members
    FOR ALL USING (
      user_id = get_current_user_id() 
      OR EXISTS (SELECT 1 FROM public.boards WHERE boards.id = board_members.board_id AND boards.user_id = get_current_user_id())
    )
    WITH CHECK (
      user_id = get_current_user_id() 
      OR EXISTS (SELECT 1 FROM public.boards WHERE boards.id = board_members.board_id AND boards.user_id = get_current_user_id())
    );

-- Task comments policies
DROP POLICY IF EXISTS "Users can view comments of accessible tasks" ON public.task_comments;
DROP POLICY IF EXISTS "Users can post comments on accessible tasks" ON public.task_comments;
DROP POLICY IF EXISTS "Users can delete their own comments" ON public.task_comments;

CREATE POLICY "Users can view comments of accessible tasks" ON public.task_comments
    FOR SELECT USING (
      EXISTS (
        SELECT 1 FROM public.tasks 
        WHERE tasks.id = task_comments.task_id 
          AND can_access_board(tasks.board_id)
      )
    );

CREATE POLICY "Users can post comments on accessible tasks" ON public.task_comments
    FOR INSERT WITH CHECK (
      user_id = get_current_user_id() 
      AND EXISTS (
        SELECT 1 FROM public.tasks 
        WHERE tasks.id = task_comments.task_id 
          AND can_access_board(tasks.board_id)
      )
    );

CREATE POLICY "Users can delete their own comments" ON public.task_comments
    FOR DELETE USING (user_id = get_current_user_id());

-- Goal Templates policies (Allow viewing shared templates)
DROP POLICY IF EXISTS "Users can view own or shared templates" ON public.goal_templates;
CREATE POLICY "Users can view own or shared templates" ON public.goal_templates
    FOR SELECT USING (
        user_id = get_current_user_id() 
        OR (share_code IS NOT NULL AND share_code != '')
    );

DROP POLICY IF EXISTS "Users can view items of own or shared templates" ON public.goal_template_items;
CREATE POLICY "Users can view items of own or shared templates" ON public.goal_template_items
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.goal_templates
            WHERE goal_templates.id = goal_template_items.template_id
              AND (goal_templates.user_id = get_current_user_id() OR (goal_templates.share_code IS NOT NULL AND goal_templates.share_code != ''))
        )
    );

-- 7. Add all collaborative and data tables to Realtime Publication
DO $$
BEGIN
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles; EXCEPTION WHEN others THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.workspaces; EXCEPTION WHEN others THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.boards; EXCEPTION WHEN others THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.board_members; EXCEPTION WHEN others THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.columns; EXCEPTION WHEN others THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.tasks; EXCEPTION WHEN others THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.task_comments; EXCEPTION WHEN others THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.goals; EXCEPTION WHEN others THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.streak_goals; EXCEPTION WHEN others THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.checklists; EXCEPTION WHEN others THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.goal_templates; EXCEPTION WHEN others THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.goal_template_items; EXCEPTION WHEN others THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.day_metadata; EXCEPTION WHEN others THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.user_preferences; EXCEPTION WHEN others THEN NULL; END;
END $$;

ALTER TABLE public.profiles REPLICA IDENTITY FULL;
ALTER TABLE public.workspaces REPLICA IDENTITY FULL;
ALTER TABLE public.boards REPLICA IDENTITY FULL;
ALTER TABLE public.board_members REPLICA IDENTITY FULL;
ALTER TABLE public.columns REPLICA IDENTITY FULL;
ALTER TABLE public.tasks REPLICA IDENTITY FULL;
ALTER TABLE public.task_comments REPLICA IDENTITY FULL;
ALTER TABLE public.goals REPLICA IDENTITY FULL;
ALTER TABLE public.streak_goals REPLICA IDENTITY FULL;
ALTER TABLE public.checklists REPLICA IDENTITY FULL;
ALTER TABLE public.goal_templates REPLICA IDENTITY FULL;
ALTER TABLE public.goal_template_items REPLICA IDENTITY FULL;
ALTER TABLE public.day_metadata REPLICA IDENTITY FULL;
ALTER TABLE public.user_preferences REPLICA IDENTITY FULL;

-- 8. Secure RPC Functions for 1-Click Board Invites (Without exposing all boards to public SELECT)
CREATE OR REPLACE FUNCTION get_board_preview_by_invite(invite_code_param TEXT)
RETURNS TABLE (
    id TEXT,
    name TEXT,
    description TEXT,
    color TEXT,
    invite_role TEXT,
    user_id TEXT,
    owner_name TEXT,
    owner_avatar TEXT
) SECURITY DEFINER AS $$
BEGIN
    RETURN QUERY
    SELECT 
        b.id,
        b.name,
        b.description,
        b.color,
        b.invite_role,
        b.user_id,
        b.owner_name,
        b.owner_avatar
    FROM public.boards b
    WHERE b.invite_code = invite_code_param;
END;
$$ LANGUAGE plpgsql;

GRANT EXECUTE ON FUNCTION get_board_preview_by_invite(TEXT) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION join_board_by_invite(
    invite_code_param TEXT, 
    member_user_id TEXT, 
    member_email TEXT
)
RETURNS JSONB SECURITY DEFINER AS $$
DECLARE
    found_board RECORD;
    assigned_role TEXT;
BEGIN
    SELECT id, name, user_id, invite_role INTO found_board 
    FROM public.boards 
    WHERE invite_code = invite_code_param;

    IF found_board IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Invalid or expired invite link');
    END IF;

    IF found_board.user_id = member_user_id THEN
        RETURN jsonb_build_object('success', true, 'board_id', found_board.id);
    END IF;

    assigned_role := COALESCE(found_board.invite_role, 'editor');

    INSERT INTO public.board_members (board_id, user_id, email, role, status, invited_by)
    VALUES (found_board.id, member_user_id, member_email, assigned_role, 'accepted', found_board.user_id)
    ON CONFLICT (board_id, user_id) 
    DO UPDATE SET role = EXCLUDED.role, status = 'accepted';

    RETURN jsonb_build_object('success', true, 'board_id', found_board.id, 'role', assigned_role);
END;
$$ LANGUAGE plpgsql;

GRANT EXECUTE ON FUNCTION join_board_by_invite(TEXT, TEXT, TEXT) TO anon, authenticated, service_role;

-- 9. Secure RPC Function for Read-Only Public Board View (No Collaboration)
CREATE OR REPLACE FUNCTION get_public_board_view(share_code_param TEXT)
RETURNS JSONB SECURITY DEFINER AS $$
DECLARE
    found_board RECORD;
    cols JSONB;
    tsk JSONB;
BEGIN
    SELECT id, name, description, color, owner_name, owner_avatar, user_id, created_at, public_view_enabled
    INTO found_board
    FROM public.boards
    WHERE public_share_code = share_code_param AND public_view_enabled = true;

    IF found_board IS NULL THEN
        RETURN NULL;
    END IF;

    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', c.id,
        'board_id', c.board_id,
        'title', c.title,
        'order', c."order"
    ) ORDER BY c."order" ASC), '[]'::jsonb)
    INTO cols
    FROM public.columns c
    WHERE c.board_id = found_board.id;

    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', t.id,
        'board_id', t.board_id,
        'column_id', t.column_id,
        'title', t.title,
        'description', t.description,
        'priority', t.priority,
        'due_date', t.due_date,
        'assignees', t.assignees,
        'labels', t.labels,
        'subtasks', t.subtasks,
        'comments', t.comments,
        'attachments', t.attachments,
        'created_at', t.created_at
    )), '[]'::jsonb)
    INTO tsk
    FROM public.tasks t
    WHERE t.board_id = found_board.id;

    RETURN jsonb_build_object(
        'board', jsonb_build_object(
            'id', found_board.id,
            'name', found_board.name,
            'description', found_board.description,
            'color', found_board.color,
            'ownerName', found_board.owner_name,
            'ownerAvatar', found_board.owner_avatar,
            'publicViewEnabled', found_board.public_view_enabled
        ),
        'columns', cols,
        'tasks', tsk
    );
END;
$$ LANGUAGE plpgsql;

GRANT EXECUTE ON FUNCTION get_public_board_view(TEXT) TO anon, authenticated, service_role;

-- 10. Goal Templates Items Persistence & Metric Precision Columns
ALTER TABLE public.goal_templates 
  ADD COLUMN IF NOT EXISTS items JSONB DEFAULT '[]'::jsonb;

ALTER TABLE public.goal_template_items 
  ADD COLUMN IF NOT EXISTS start_value NUMERIC,
  ADD COLUMN IF NOT EXISTS target_value NUMERIC,
  ADD COLUMN IF NOT EXISTS current_value NUMERIC,
  ADD COLUMN IF NOT EXISTS unit TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS precision NUMERIC DEFAULT 1;

ALTER TABLE public.goals 
  ADD COLUMN IF NOT EXISTS start_value NUMERIC,
  ADD COLUMN IF NOT EXISTS target_value NUMERIC,
  ADD COLUMN IF NOT EXISTS current_value NUMERIC,
  ADD COLUMN IF NOT EXISTS unit TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS precision NUMERIC DEFAULT 1;
