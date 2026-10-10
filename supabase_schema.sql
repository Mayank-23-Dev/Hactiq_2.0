-- Hactiq Supabase Database Schema
-- Paste this script directly into the Supabase SQL Editor to initialize your database.

-- Drop existing tables if they exist to start fresh (in order of dependencies)
DROP TABLE IF EXISTS activities CASCADE;
DROP TABLE IF EXISTS day_metadata CASCADE;
DROP TABLE IF EXISTS checklists CASCADE;
DROP TABLE IF EXISTS goal_templates CASCADE;
DROP TABLE IF EXISTS streak_goals CASCADE;
DROP TABLE IF EXISTS goals CASCADE;
DROP TABLE IF EXISTS notifications CASCADE;
DROP TABLE IF EXISTS user_preferences CASCADE;
DROP TABLE IF EXISTS task_comments CASCADE;
DROP TABLE IF EXISTS tasks CASCADE;
DROP TABLE IF EXISTS columns CASCADE;
DROP TABLE IF EXISTS boards CASCADE;
DROP TABLE IF EXISTS workspaces CASCADE;
DROP TABLE IF EXISTS profiles CASCADE;

-- 1. Profiles Table (Holds core user details linked by Firebase Auth UID)
CREATE TABLE profiles (
    id TEXT PRIMARY KEY, -- Firebase UID
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    avatar TEXT,
    bio TEXT DEFAULT 'Product Designer & Developer',
    avatar_url TEXT DEFAULT '',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- 2. Workspaces Table
CREATE TABLE workspaces (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- 3. Boards Table (Maps to Kanban boards)
CREATE TABLE boards (
    id TEXT PRIMARY KEY,
    workspace_id TEXT REFERENCES workspaces(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    color TEXT DEFAULT '#6366f1',
    invite_code TEXT UNIQUE,
    invite_role TEXT DEFAULT 'editor',
    public_view_enabled BOOLEAN DEFAULT false,
    public_share_code TEXT UNIQUE,
    owner_name TEXT,
    owner_email TEXT,
    owner_avatar TEXT,
    last_modified TEXT NOT NULL, -- YYYY-MM-DD format
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- 3b. Board Members Table (Collaborators on Kanban boards)
CREATE TABLE board_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    board_id TEXT NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
    user_id TEXT REFERENCES profiles(id) ON DELETE CASCADE,
    email TEXT,
    role TEXT NOT NULL DEFAULT 'editor', -- 'editor' or 'viewer'
    status TEXT NOT NULL DEFAULT 'accepted',
    invited_by TEXT REFERENCES profiles(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE (board_id, user_id)
);

-- 4. Columns Table (Stages in Kanban boards)
CREATE TABLE columns (
    id TEXT PRIMARY KEY,
    board_id TEXT NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- 5. Tasks Table (Kanban Tasks)
CREATE TABLE tasks (
    id TEXT PRIMARY KEY,
    board_id TEXT NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
    column_id TEXT NOT NULL REFERENCES columns(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    priority TEXT DEFAULT 'medium',
    due_date TEXT DEFAULT '', -- YYYY-MM-DD
    assignees TEXT[] DEFAULT '{}',
    labels TEXT[] DEFAULT '{}',
    subtasks JSONB DEFAULT '[]'::jsonb,
    comments INTEGER DEFAULT 0,
    attachments INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- 6. Task Comments Table
CREATE TABLE task_comments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    comment_text TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- 7. User Preferences Table (Persists Settings options, Theme, and Custom Configs)
CREATE TABLE user_preferences (
    id TEXT PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
    theme TEXT DEFAULT 'system',
    email_digest BOOLEAN DEFAULT TRUE,
    push_notifications BOOLEAN DEFAULT FALSE,
    task_updates BOOLEAN DEFAULT TRUE,
    custom_config JSONB DEFAULT '{}'::jsonb,
    ai_features JSONB DEFAULT '{}'::jsonb,
    groq_api_key TEXT DEFAULT '',
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- 8. Notifications Table
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    read BOOLEAN DEFAULT FALSE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- 9. Goals Table (Goal Tracker Goals)
CREATE TABLE goals (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    category TEXT DEFAULT 'Other',
    priority TEXT DEFAULT 'medium',
    completed BOOLEAN DEFAULT FALSE NOT NULL,
    date TEXT NOT NULL, -- YYYY-MM-DD
    notes TEXT DEFAULT '',
    streak_id TEXT,
    status TEXT DEFAULT 'todo',
    start_value NUMERIC,
    target_value NUMERIC,
    current_value NUMERIC,
    unit TEXT DEFAULT '',
    precision NUMERIC DEFAULT 1,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- 10. Streak Goals Table (Goal Tracker Recurring Streak Goals)
CREATE TABLE streak_goals (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    category TEXT DEFAULT 'Other',
    priority TEXT DEFAULT 'medium',
    notes TEXT DEFAULT '',
    start_date TEXT NOT NULL, -- YYYY-MM-DD
    end_date TEXT NOT NULL, -- YYYY-MM-DD
    frequency TEXT DEFAULT 'daily',
    custom_days INTEGER[] DEFAULT '{}',
    active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- 11. Goal Templates Table
CREATE TABLE goal_templates (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    due_date TEXT DEFAULT '',
    share_code TEXT UNIQUE,
    items JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- 11b. Goal Template Items Table (Goals inside templates)
CREATE TABLE goal_template_items (
    id TEXT PRIMARY KEY,
    template_id TEXT NOT NULL REFERENCES goal_templates(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    category TEXT DEFAULT 'Other',
    priority TEXT DEFAULT 'medium',
    notes TEXT DEFAULT '',
    start_value NUMERIC,
    target_value NUMERIC,
    current_value NUMERIC,
    unit TEXT DEFAULT '',
    precision NUMERIC DEFAULT 1,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- 12. Day Metadata Table (Mood/Energy metrics)
CREATE TABLE day_metadata (
    user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    date TEXT NOT NULL, -- YYYY-MM-DD
    mood TEXT,
    energy TEXT,
    PRIMARY KEY (user_id, date)
);

-- 13. Checklists Table
CREATE TABLE checklists (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    due_date TEXT NOT NULL, -- YYYY-MM-DD
    assignee TEXT,
    items JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- Enable RLS on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE boards ENABLE ROW LEVEL SECURITY;
ALTER TABLE columns ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE streak_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE goal_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE goal_template_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE day_metadata ENABLE ROW LEVEL SECURITY;
ALTER TABLE checklists ENABLE ROW LEVEL SECURITY;

-- Create helper function to extract user_id from custom headers
-- Since Firebase Auth handles authentication client-side and we use the Supabase Anon client,
-- we securely pass the user's Firebase UID via the 'x-user-id' header.
CREATE OR REPLACE FUNCTION get_current_user_id()
RETURNS TEXT AS $$
BEGIN
  RETURN COALESCE(
    nullif(auth.jwt() ->> 'sub', ''),
    current_setting('request.headers', true)::json->>'x-user-id',
    ''
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RLS Policies mapping get_current_user_id() to user ownership

-- profiles policies
CREATE POLICY "Users can manage their own profiles" ON profiles
    FOR ALL USING (id = get_current_user_id()) WITH CHECK (id = get_current_user_id());

-- workspaces policies
CREATE POLICY "Users can manage their own workspaces" ON workspaces
    FOR ALL USING (user_id = get_current_user_id()) WITH CHECK (user_id = get_current_user_id());

-- Helper security functions for Board Membership
CREATE OR REPLACE FUNCTION can_access_board(b_id TEXT)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM boards 
    WHERE boards.id = b_id 
      AND (
        boards.user_id = get_current_user_id()
        OR boards.public_view_enabled = true
        OR EXISTS (
          SELECT 1 FROM board_members 
          WHERE board_members.board_id = b_id 
            AND board_members.user_id = get_current_user_id()
        )
      )
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION can_edit_board(b_id TEXT)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM boards 
    WHERE boards.id = b_id 
      AND (
        boards.user_id = get_current_user_id()
        OR EXISTS (
          SELECT 1 FROM board_members 
          WHERE board_members.board_id = b_id 
            AND board_members.user_id = get_current_user_id()
            AND board_members.role = 'editor'
        )
      )
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- boards policies
CREATE POLICY "Users can view boards they own or are members of" ON boards
    FOR SELECT USING (
        user_id = get_current_user_id() 
        OR can_access_board(id)
    );

CREATE POLICY "Users can insert their own boards" ON boards
    FOR INSERT WITH CHECK (user_id = get_current_user_id());

CREATE POLICY "Users can update their own boards or as editor" ON boards
    FOR UPDATE USING (user_id = get_current_user_id() OR can_edit_board(id));

CREATE POLICY "Users can delete their own boards" ON boards
    FOR DELETE USING (user_id = get_current_user_id());

-- board_members policies
ALTER TABLE board_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view board members of accessible boards" ON board_members
    FOR SELECT USING (can_access_board(board_id) OR user_id = get_current_user_id());

CREATE POLICY "Users can join board or owner can manage members" ON board_members
    FOR ALL USING (
      user_id = get_current_user_id() 
      OR EXISTS (SELECT 1 FROM boards WHERE boards.id = board_members.board_id AND boards.user_id = get_current_user_id())
    )
    WITH CHECK (
      user_id = get_current_user_id() 
      OR EXISTS (SELECT 1 FROM boards WHERE boards.id = board_members.board_id AND boards.user_id = get_current_user_id())
    );

-- columns policies
CREATE POLICY "Users can view columns of accessible boards" ON columns
    FOR SELECT USING (can_access_board(board_id));

CREATE POLICY "Users can edit columns of editable boards" ON columns
    FOR ALL USING (can_edit_board(board_id)) WITH CHECK (can_edit_board(board_id));

-- tasks policies
CREATE POLICY "Users can view tasks of accessible boards" ON tasks
    FOR SELECT USING (can_access_board(board_id));

CREATE POLICY "Users can edit tasks of editable boards" ON tasks
    FOR ALL USING (can_edit_board(board_id)) WITH CHECK (can_edit_board(board_id));

-- task_comments policies
CREATE POLICY "Users can view comments of accessible tasks" ON task_comments
    FOR SELECT USING (
      EXISTS (
        SELECT 1 FROM tasks 
        WHERE tasks.id = task_comments.task_id 
          AND can_access_board(tasks.board_id)
      )
    );

CREATE POLICY "Users can post comments on accessible tasks" ON task_comments
    FOR INSERT WITH CHECK (
      user_id = get_current_user_id() 
      AND EXISTS (
        SELECT 1 FROM tasks 
        WHERE tasks.id = task_comments.task_id 
          AND can_access_board(tasks.board_id)
      )
    );

CREATE POLICY "Users can delete their own comments" ON task_comments
    FOR DELETE USING (user_id = get_current_user_id());

-- user_preferences policies
CREATE POLICY "Users can manage their own preferences" ON user_preferences
    FOR ALL USING (id = get_current_user_id()) WITH CHECK (id = get_current_user_id());

-- notifications policies
CREATE POLICY "Users can manage their own notifications" ON notifications
    FOR ALL USING (user_id = get_current_user_id()) WITH CHECK (user_id = get_current_user_id());

-- goals policies
CREATE POLICY "Users can manage their own goals" ON goals
    FOR ALL USING (user_id = get_current_user_id()) WITH CHECK (user_id = get_current_user_id());

-- streak_goals policies
CREATE POLICY "Users can manage their own streak goals" ON streak_goals
    FOR ALL USING (user_id = get_current_user_id()) WITH CHECK (user_id = get_current_user_id());

-- goal_templates policies
CREATE POLICY "Users can manage their own templates or view shared" ON goal_templates
    FOR SELECT USING (user_id = get_current_user_id() OR (share_code IS NOT NULL AND share_code != ''));

CREATE POLICY "Users can insert their own templates" ON goal_templates
    FOR INSERT WITH CHECK (user_id = get_current_user_id());

CREATE POLICY "Users can update their own templates" ON goal_templates
    FOR UPDATE USING (user_id = get_current_user_id());

CREATE POLICY "Users can delete their own templates" ON goal_templates
    FOR DELETE USING (user_id = get_current_user_id());

-- goal_template_items policies
CREATE POLICY "Users can view template items of accessible templates" ON goal_template_items
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM goal_templates
            WHERE goal_templates.id = goal_template_items.template_id
              AND (goal_templates.user_id = get_current_user_id() OR (goal_templates.share_code IS NOT NULL AND goal_templates.share_code != ''))
        )
    );

CREATE POLICY "Users can manage items of their own templates" ON goal_template_items
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM goal_templates
            WHERE goal_templates.id = goal_template_items.template_id
              AND goal_templates.user_id = get_current_user_id()
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM goal_templates
            WHERE goal_templates.id = goal_template_items.template_id
              AND goal_templates.user_id = get_current_user_id()
        )
    );

-- day_metadata policies
CREATE POLICY "Users can manage their own day metadata" ON day_metadata
    FOR ALL USING (user_id = get_current_user_id()) WITH CHECK (user_id = get_current_user_id());

-- checklists policies
CREATE POLICY "Users can manage their own checklists" ON checklists
    FOR ALL USING (user_id = get_current_user_id()) WITH CHECK (user_id = get_current_user_id());

-- Performance Optimization Indexes
CREATE INDEX IF NOT EXISTS idx_workspaces_user ON workspaces(user_id);
CREATE INDEX IF NOT EXISTS idx_boards_user ON boards(user_id);
CREATE INDEX IF NOT EXISTS idx_boards_workspace ON boards(workspace_id);
CREATE INDEX IF NOT EXISTS idx_board_members_board ON board_members(board_id);
CREATE INDEX IF NOT EXISTS idx_board_members_user ON board_members(user_id);
CREATE INDEX IF NOT EXISTS idx_columns_board ON columns(board_id);
CREATE INDEX IF NOT EXISTS idx_tasks_board ON tasks(board_id);
CREATE INDEX IF NOT EXISTS idx_tasks_column ON tasks(column_id);
CREATE INDEX IF NOT EXISTS idx_task_comments_task ON task_comments(task_id);
CREATE INDEX IF NOT EXISTS idx_task_comments_user ON task_comments(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_goals_user_date ON goals(user_id, date);
CREATE INDEX IF NOT EXISTS idx_streak_goals_user ON streak_goals(user_id);
CREATE INDEX IF NOT EXISTS idx_goal_templates_user ON goal_templates(user_id);
CREATE INDEX IF NOT EXISTS idx_goal_template_items_template ON goal_template_items(template_id);
CREATE INDEX IF NOT EXISTS idx_checklists_user ON checklists(user_id);

-- Enable Supabase Realtime Replication for the user data tables
ALTER PUBLICATION supabase_realtime ADD TABLE boards;
ALTER PUBLICATION supabase_realtime ADD TABLE board_members;
ALTER PUBLICATION supabase_realtime ADD TABLE columns;
ALTER PUBLICATION supabase_realtime ADD TABLE tasks;
ALTER PUBLICATION supabase_realtime ADD TABLE task_comments;
ALTER PUBLICATION supabase_realtime ADD TABLE goals;
ALTER PUBLICATION supabase_realtime ADD TABLE streak_goals;
ALTER PUBLICATION supabase_realtime ADD TABLE goal_templates;
ALTER PUBLICATION supabase_realtime ADD TABLE goal_template_items;
ALTER PUBLICATION supabase_realtime ADD TABLE day_metadata;
ALTER PUBLICATION supabase_realtime ADD TABLE checklists;

-- Secure RPC Functions for 1-Click Board Invites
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
    FROM boards b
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
    FROM boards 
    WHERE invite_code = invite_code_param;

    IF found_board IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Invalid or expired invite link');
    END IF;

    IF found_board.user_id = member_user_id THEN
        RETURN jsonb_build_object('success', true, 'board_id', found_board.id);
    END IF;

    assigned_role := COALESCE(found_board.invite_role, 'editor');

    INSERT INTO board_members (board_id, user_id, email, role, status, invited_by)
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
    FROM boards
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
    FROM columns c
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
    FROM tasks t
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

-- ==============================================================================
-- 15. ENABLE REALTIME SYNC FOR EVERYTHING
-- This ensures live instantaneous sync across all browser tabs, devices, and team members!
-- ==============================================================================

DO $$
BEGIN
  -- Add tables to realtime publication (ignore if already added)
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE profiles; EXCEPTION WHEN others THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE workspaces; EXCEPTION WHEN others THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE boards; EXCEPTION WHEN others THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE board_members; EXCEPTION WHEN others THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE columns; EXCEPTION WHEN others THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE tasks; EXCEPTION WHEN others THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE task_comments; EXCEPTION WHEN others THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE goals; EXCEPTION WHEN others THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE streak_goals; EXCEPTION WHEN others THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE checklists; EXCEPTION WHEN others THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE goal_templates; EXCEPTION WHEN others THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE goal_template_items; EXCEPTION WHEN others THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE day_metadata; EXCEPTION WHEN others THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE user_preferences; EXCEPTION WHEN others THEN NULL; END;
END $$;

-- Set REPLICA IDENTITY FULL on all tables so DELETE events send full old payload
ALTER TABLE profiles REPLICA IDENTITY FULL;
ALTER TABLE workspaces REPLICA IDENTITY FULL;
ALTER TABLE boards REPLICA IDENTITY FULL;
ALTER TABLE board_members REPLICA IDENTITY FULL;
ALTER TABLE columns REPLICA IDENTITY FULL;
ALTER TABLE tasks REPLICA IDENTITY FULL;
ALTER TABLE task_comments REPLICA IDENTITY FULL;
ALTER TABLE goals REPLICA IDENTITY FULL;
ALTER TABLE streak_goals REPLICA IDENTITY FULL;
ALTER TABLE checklists REPLICA IDENTITY FULL;
ALTER TABLE goal_templates REPLICA IDENTITY FULL;
ALTER TABLE goal_template_items REPLICA IDENTITY FULL;
ALTER TABLE day_metadata REPLICA IDENTITY FULL;
ALTER TABLE user_preferences REPLICA IDENTITY FULL;


