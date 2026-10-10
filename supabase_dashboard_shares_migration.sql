-- ==============================================================================
-- Migration: Dashboard Sharing & Friend Dashboard Viewing
-- Run this script in the Supabase Dashboard -> SQL Editor (Project: hactiq)
-- ==============================================================================

-- 1. Helper function to extract user email from custom headers or JWT
CREATE OR REPLACE FUNCTION public.get_current_user_email()
RETURNS TEXT AS $$
BEGIN
  RETURN COALESCE(
    nullif(auth.jwt() ->> 'email', ''),
    current_setting('request.headers', true)::json->>'x-user-email',
    ''
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.get_current_user_email() TO anon, authenticated, service_role;

-- 2. Create dashboard_shares table
CREATE TABLE IF NOT EXISTS public.dashboard_shares (
    id TEXT PRIMARY KEY,
    owner_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    owner_email TEXT NOT NULL,
    owner_name TEXT NOT NULL,
    owner_avatar TEXT,
    shared_with_email TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- Unique index to prevent duplicate shares between the same owner and email
CREATE UNIQUE INDEX IF NOT EXISTS idx_dashboard_shares_owner_email 
ON public.dashboard_shares (owner_id, LOWER(shared_with_email));

CREATE INDEX IF NOT EXISTS idx_dashboard_shares_shared_with 
ON public.dashboard_shares (LOWER(shared_with_email));

CREATE INDEX IF NOT EXISTS idx_dashboard_shares_owner 
ON public.dashboard_shares (owner_id);

-- 3. Grant schema & table privileges to anon, authenticated, and service_role
GRANT ALL ON TABLE public.dashboard_shares TO anon, authenticated, service_role;

-- 4. Enable Row Level Security (RLS) on dashboard_shares
ALTER TABLE public.dashboard_shares ENABLE ROW LEVEL SECURITY;

-- 5. Helper function: check if viewer has permission to view owner's dashboard
CREATE OR REPLACE FUNCTION public.has_dashboard_share_access(target_user_id TEXT)
RETURNS BOOLEAN AS $$
DECLARE
  v_uid TEXT := get_current_user_id();
  v_email TEXT := LOWER(get_current_user_email());
BEGIN
  -- User can always view their own data
  IF target_user_id = v_uid THEN
    RETURN TRUE;
  END IF;

  -- Check if share exists for the current user's email
  IF v_email != '' THEN
    RETURN EXISTS (
      SELECT 1 FROM public.dashboard_shares
      WHERE owner_id = target_user_id
        AND LOWER(shared_with_email) = v_email
    );
  END IF;

  RETURN FALSE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.has_dashboard_share_access(TEXT) TO anon, authenticated, service_role;

-- 6. RLS Policies for dashboard_shares
DROP POLICY IF EXISTS "Users can view relevant dashboard shares" ON public.dashboard_shares;
DROP POLICY IF EXISTS "Users can create dashboard shares" ON public.dashboard_shares;
DROP POLICY IF EXISTS "Users can delete their own dashboard shares" ON public.dashboard_shares;

CREATE POLICY "Users can view relevant dashboard shares" ON public.dashboard_shares
  FOR SELECT USING (
    owner_id = get_current_user_id()
    OR LOWER(shared_with_email) = LOWER(get_current_user_email())
    OR get_current_user_id() != ''
    OR get_current_user_email() != ''
  );

CREATE POLICY "Users can create dashboard shares" ON public.dashboard_shares
  FOR INSERT WITH CHECK (
    owner_id = get_current_user_id() OR get_current_user_id() != ''
  );

CREATE POLICY "Users can delete their own dashboard shares" ON public.dashboard_shares
  FOR DELETE USING (
    owner_id = get_current_user_id() 
    OR LOWER(shared_with_email) = LOWER(get_current_user_email())
  );

-- 7. Update SELECT policies on user tables so friends with access can view them

-- Goals
DROP POLICY IF EXISTS "Users can view own or shared goals" ON public.goals;
CREATE POLICY "Users can view own or shared goals" ON public.goals
  FOR SELECT USING (
    user_id = get_current_user_id()
    OR has_dashboard_share_access(user_id)
  );

-- Streak Goals
DROP POLICY IF EXISTS "Users can view own or shared streak goals" ON public.streak_goals;
CREATE POLICY "Users can view own or shared streak goals" ON public.streak_goals
  FOR SELECT USING (
    user_id = get_current_user_id()
    OR has_dashboard_share_access(user_id)
  );

-- Checklists
DROP POLICY IF EXISTS "Users can view own or shared checklists" ON public.checklists;
CREATE POLICY "Users can view own or shared checklists" ON public.checklists
  FOR SELECT USING (
    user_id = get_current_user_id()
    OR has_dashboard_share_access(user_id)
  );

-- Day Metadata
DROP POLICY IF EXISTS "Users can view own or shared day metadata" ON public.day_metadata;
CREATE POLICY "Users can view own or shared day metadata" ON public.day_metadata
  FOR SELECT USING (
    user_id = get_current_user_id()
    OR has_dashboard_share_access(user_id)
  );

-- Helper function: check if board is accessible (now includes dashboard share access)
CREATE OR REPLACE FUNCTION public.can_access_board(b_id TEXT)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.boards 
    WHERE boards.id = b_id 
      AND (
        boards.user_id = get_current_user_id()
        OR boards.public_view_enabled = true
        OR has_dashboard_share_access(boards.user_id)
        OR EXISTS (
          SELECT 1 FROM public.board_members 
          WHERE board_members.board_id = b_id 
            AND board_members.user_id = get_current_user_id()
        )
      )
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.can_access_board(TEXT) TO anon, authenticated, service_role;

-- Boards
DROP POLICY IF EXISTS "Users can view own, member or shared boards" ON public.boards;
CREATE POLICY "Users can view own, member or shared boards" ON public.boards
  FOR SELECT USING (
    user_id = get_current_user_id()
    OR public_view_enabled = true
    OR can_access_board(id)
    OR has_dashboard_share_access(user_id)
  );

-- Columns
DROP POLICY IF EXISTS "Users can view columns of accessible boards" ON public.columns;
CREATE POLICY "Users can view columns of accessible boards" ON public.columns
  FOR SELECT USING (
    can_access_board(board_id) 
    OR EXISTS (
      SELECT 1 FROM public.boards 
      WHERE boards.id = columns.board_id 
        AND (boards.user_id = get_current_user_id() OR boards.public_view_enabled = true OR has_dashboard_share_access(boards.user_id))
    )
  );

-- Tasks
DROP POLICY IF EXISTS "Users can view tasks" ON public.tasks;
CREATE POLICY "Users can view tasks" ON public.tasks
  FOR SELECT USING (
    can_access_board(board_id) 
    OR EXISTS (
      SELECT 1 FROM public.boards 
      WHERE boards.id = tasks.board_id 
        AND (boards.user_id = get_current_user_id() OR boards.public_view_enabled = true OR has_dashboard_share_access(boards.user_id))
    )
  );

-- 8. High-Performance RPC function to retrieve all friend dashboard data in one call
CREATE OR REPLACE FUNCTION public.get_friend_dashboard_bundle(
    owner_id_param TEXT, 
    viewer_email_param TEXT
)
RETURNS JSONB SECURITY DEFINER AS $$
DECLARE
    found_share RECORD;
    found_profile RECORD;
    b_data JSONB;
    c_data JSONB;
    t_data JSONB;
    g_data JSONB;
    sg_data JSONB;
    chk_data JSONB;
    d_data JSONB;
    clean_email TEXT := LOWER(TRIM(viewer_email_param));
BEGIN
    -- Verify access: either viewer is the owner or there is an active share
    SELECT * INTO found_share 
    FROM public.dashboard_shares 
    WHERE owner_id = owner_id_param 
      AND LOWER(shared_with_email) = clean_email
    LIMIT 1;

    IF found_share IS NULL AND get_current_user_id() != owner_id_param THEN
        IF LOWER(get_current_user_email()) != clean_email THEN
            RETURN jsonb_build_object('success', false, 'error', 'Unauthorized access to friend dashboard.');
        END IF;
    END IF;

    -- Fetch owner profile
    SELECT id, name, email, avatar, bio, avatar_url INTO found_profile
    FROM public.profiles
    WHERE id = owner_id_param;

    -- Fetch boards
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', b.id,
        'name', b.name,
        'description', b.description,
        'color', b.color,
        'lastModified', b.last_modified,
        'userId', b.user_id,
        'ownerName', b.owner_name,
        'ownerEmail', b.owner_email,
        'ownerAvatar', b.owner_avatar
    )), '[]'::jsonb)
    INTO b_data
    FROM public.boards b
    WHERE b.user_id = owner_id_param;

    -- Fetch columns
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', col.id,
        'boardId', col.board_id,
        'title', col.title
    )), '[]'::jsonb)
    INTO c_data
    FROM public.columns col
    WHERE col.board_id IN (SELECT id FROM public.boards WHERE user_id = owner_id_param);

    -- Fetch tasks
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', t.id,
        'boardId', t.board_id,
        'columnId', t.column_id,
        'title', t.title,
        'description', t.description,
        'priority', t.priority,
        'dueDate', t.due_date,
        'assignees', t.assignees,
        'labels', t.labels,
        'subtasks', t.subtasks,
        'comments', t.comments,
        'attachments', t.attachments
    )), '[]'::jsonb)
    INTO t_data
    FROM public.tasks t
    WHERE t.board_id IN (SELECT id FROM public.boards WHERE user_id = owner_id_param);

    -- Fetch goals
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', g.id,
        'title', g.title,
        'category', g.category,
        'priority', g.priority,
        'completed', g.completed,
        'date', g.date,
        'notes', g.notes,
        'streakId', g.streak_id,
        'status', g.status,
        'startValue', g.start_value,
        'targetValue', g.target_value,
        'currentValue', g.current_value,
        'unit', g.unit,
        'precision', g.precision
    )), '[]'::jsonb)
    INTO g_data
    FROM public.goals g
    WHERE g.user_id = owner_id_param;

    -- Fetch streak goals
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', sg.id,
        'title', sg.title,
        'category', sg.category,
        'priority', sg.priority,
        'notes', sg.notes,
        'startDate', sg.start_date,
        'endDate', sg.end_date,
        'frequency', sg.frequency,
        'customDays', sg.custom_days,
        'active', sg.active,
        'createdAt', sg.created_at
    )), '[]'::jsonb)
    INTO sg_data
    FROM public.streak_goals sg
    WHERE sg.user_id = owner_id_param;

    -- Fetch checklists
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', chk.id,
        'title', chk.title,
        'dueDate', chk.due_date,
        'assignee', chk.assignee,
        'items', chk.items,
        'createdAt', chk.created_at
    )), '[]'::jsonb)
    INTO chk_data
    FROM public.checklists chk
    WHERE chk.user_id = owner_id_param;

    -- Fetch day metadata
    SELECT COALESCE(jsonb_object_agg(dm.date, jsonb_build_object(
        'date', dm.date,
        'mood', dm.mood,
        'journal', dm.journal,
        'note', dm.note,
        'updatedAt', dm.updated_at
    )), '{}'::jsonb)
    INTO d_data
    FROM public.day_metadata dm
    WHERE dm.user_id = owner_id_param;

    RETURN jsonb_build_object(
        'success', true,
        'ownerProfile', jsonb_build_object(
            'name', COALESCE(found_profile.name, found_share.owner_name, 'Friend'),
            'email', COALESCE(found_profile.email, found_share.owner_email, ''),
            'avatar', COALESCE(found_profile.avatar, found_share.owner_avatar, 'FR'),
            'bio', COALESCE(found_profile.bio, 'Productive Hactiq User'),
            'avatarUrl', COALESCE(found_profile.avatar_url, '')
        ),
        'boards', b_data,
        'columns', c_data,
        'tasks', t_data,
        'goals', g_data,
        'streakGoals', sg_data,
        'checklists', chk_data,
        'dailyMetadata', d_data
    );
END;
$$ LANGUAGE plpgsql;

GRANT EXECUTE ON FUNCTION public.get_friend_dashboard_bundle(TEXT, TEXT) TO anon, authenticated, service_role;

-- 8b. Single Workspace View RPC (loads board + columns + tasks on demand)
CREATE OR REPLACE FUNCTION public.get_friend_board_view(board_id_param TEXT)
RETURNS JSONB SECURITY DEFINER AS $$
DECLARE
    found_board RECORD;
    cols JSONB;
    tsk JSONB;
BEGIN
    SELECT id, name, description, color, last_modified, user_id, owner_name, owner_email, owner_avatar, public_view_enabled
    INTO found_board
    FROM public.boards
    WHERE id = board_id_param
      AND (
        user_id = get_current_user_id()
        OR public_view_enabled = true
        OR has_dashboard_share_access(user_id)
        OR can_access_board(id)
      );

    IF found_board IS NULL THEN
        RETURN NULL;
    END IF;

    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', c.id,
        'boardId', c.board_id,
        'title', c.title
    )), '[]'::jsonb)
    INTO cols
    FROM public.columns c
    WHERE c.board_id = found_board.id;

    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', t.id,
        'boardId', t.board_id,
        'columnId', t.column_id,
        'title', t.title,
        'description', t.description,
        'priority', t.priority,
        'dueDate', t.due_date,
        'assignees', t.assignees,
        'labels', t.labels,
        'subtasks', t.subtasks,
        'comments', t.comments,
        'attachments', t.attachments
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
            'lastModified', found_board.last_modified,
            'userId', found_board.user_id,
            'ownerName', found_board.owner_name,
            'ownerEmail', found_board.owner_email,
            'ownerAvatar', found_board.owner_avatar,
            'publicViewEnabled', found_board.public_view_enabled
        ),
        'columns', cols,
        'tasks', tsk
    );
END;
$$ LANGUAGE plpgsql;

GRANT EXECUTE ON FUNCTION public.get_friend_board_view(TEXT) TO anon, authenticated, service_role;

-- 9. Realtime publication
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.dashboard_shares;
EXCEPTION WHEN others THEN NULL;
END $$;

ALTER TABLE public.dashboard_shares REPLICA IDENTITY FULL;
