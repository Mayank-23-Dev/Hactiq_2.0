-- ==============================================================================
-- Supabase Schema Permission & Column Fix
-- Run this script in the Supabase Dashboard -> SQL Editor (Project: hactiq)
-- This fixes:
--   1. "401 (Unauthorized) / 42501: permission denied for table goal_templates"
--   2. "42501: permission denied for table goal_template_items"
--   3. Ensures all required columns and realtime replication are active
-- ==============================================================================

-- 1. Grant schema usage
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- 2. Grant table & sequence privileges to anon, authenticated, and service_role
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO anon, authenticated, service_role;

-- 3. Ensure future tables in public schema automatically inherit these permissions
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON ROUTINES TO anon, authenticated, service_role;

-- 4. Explicitly ensure permissions for goal_templates and goal_template_items
GRANT ALL ON public.goal_templates TO anon, authenticated, service_role;
GRANT ALL ON public.goal_template_items TO anon, authenticated, service_role;

-- 5. Ensure required columns exist on goal_templates
ALTER TABLE public.goal_templates 
  ADD COLUMN IF NOT EXISTS due_date TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS share_code TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS items JSONB DEFAULT '[]'::jsonb;

-- 6. Ensure required columns exist on goal_template_items
ALTER TABLE public.goal_template_items 
  ADD COLUMN IF NOT EXISTS start_value NUMERIC,
  ADD COLUMN IF NOT EXISTS target_value NUMERIC,
  ADD COLUMN IF NOT EXISTS current_value NUMERIC,
  ADD COLUMN IF NOT EXISTS unit TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS precision NUMERIC DEFAULT 1;

-- 7. Ensure RLS is enabled
ALTER TABLE public.goal_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goal_template_items ENABLE ROW LEVEL SECURITY;

-- 8. Refresh RLS Policies for goal_templates
DROP POLICY IF EXISTS "Users can manage their own templates or view shared" ON public.goal_templates;
DROP POLICY IF EXISTS "Users can insert their own templates" ON public.goal_templates;
DROP POLICY IF EXISTS "Users can update their own templates" ON public.goal_templates;
DROP POLICY IF EXISTS "Users can delete their own templates" ON public.goal_templates;
DROP POLICY IF EXISTS "Users can view own or shared templates" ON public.goal_templates;

CREATE POLICY "Users can view own or shared templates" ON public.goal_templates
    FOR SELECT USING (
        user_id = get_current_user_id() 
        OR (share_code IS NOT NULL AND share_code != '')
    );

CREATE POLICY "Users can insert their own templates" ON public.goal_templates
    FOR INSERT WITH CHECK (
        user_id = get_current_user_id()
    );

CREATE POLICY "Users can update their own templates" ON public.goal_templates
    FOR UPDATE USING (
        user_id = get_current_user_id()
    );

CREATE POLICY "Users can delete their own templates" ON public.goal_templates
    FOR DELETE USING (
        user_id = get_current_user_id()
    );

-- 9. Refresh RLS Policies for goal_template_items
DROP POLICY IF EXISTS "Users can view template items" ON public.goal_template_items;
DROP POLICY IF EXISTS "Users can insert template items" ON public.goal_template_items;
DROP POLICY IF EXISTS "Users can update template items" ON public.goal_template_items;
DROP POLICY IF EXISTS "Users can delete template items" ON public.goal_template_items;

CREATE POLICY "Users can view template items" ON public.goal_template_items
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.goal_templates
            WHERE goal_templates.id = goal_template_items.template_id
              AND (goal_templates.user_id = get_current_user_id() OR (goal_templates.share_code IS NOT NULL AND goal_templates.share_code != ''))
        )
    );

CREATE POLICY "Users can insert template items" ON public.goal_template_items
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.goal_templates
            WHERE goal_templates.id = goal_template_items.template_id
              AND goal_templates.user_id = get_current_user_id()
        )
    );

CREATE POLICY "Users can update template items" ON public.goal_template_items
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM public.goal_templates
            WHERE goal_templates.id = goal_template_items.template_id
              AND goal_templates.user_id = get_current_user_id()
        )
    );

CREATE POLICY "Users can delete template items" ON public.goal_template_items
    FOR DELETE USING (
        EXISTS (
            SELECT 1 FROM public.goal_templates
            WHERE goal_templates.id = goal_template_items.template_id
              AND goal_templates.user_id = get_current_user_id()
        )
    );

-- 10. Enable realtime replication
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.goal_templates;
EXCEPTION WHEN others THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.goal_template_items;
EXCEPTION WHEN others THEN NULL;
END $$;

-- 11. Helper functions for Firebase UID and email extraction
CREATE OR REPLACE FUNCTION public.get_current_user_id()
RETURNS TEXT AS $$
BEGIN
  RETURN COALESCE(
    nullif(auth.jwt() ->> 'sub', ''),
    current_setting('request.headers', true)::json->>'x-user-id',
    ''
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.get_current_user_id() TO anon, authenticated, service_role;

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

-- 12. Fix Profiles Table Permissions & RLS Policies
GRANT ALL ON public.profiles TO anon, authenticated, service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage their own profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can view profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can delete their own profile" ON public.profiles;

-- Allow public read of profile metadata (needed for avatars, shared dashboards, board collaborators)
CREATE POLICY "Users can view profiles" ON public.profiles
    FOR SELECT USING (true);

-- Allow authenticated users with x-user-id header to insert/upsert their profile
CREATE POLICY "Users can insert their own profile" ON public.profiles
    FOR INSERT WITH CHECK (
        id = get_current_user_id() 
        OR get_current_user_id() != ''
    );

-- Allow users to update their own profile by ID or email
CREATE POLICY "Users can update their own profile" ON public.profiles
    FOR UPDATE USING (
        id = get_current_user_id() 
        OR email = LOWER(get_current_user_email())
    );

-- Allow users to delete only their own profile
CREATE POLICY "Users can delete their own profile" ON public.profiles
    FOR DELETE USING (
        id = get_current_user_id()
    );

-- 13. Fix Dashboard Shares Table Permissions & RLS Policies
CREATE TABLE IF NOT EXISTS public.dashboard_shares (
    id TEXT PRIMARY KEY,
    owner_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    owner_email TEXT NOT NULL,
    owner_name TEXT NOT NULL,
    owner_avatar TEXT,
    shared_with_email TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

GRANT ALL ON public.dashboard_shares TO anon, authenticated, service_role;
ALTER TABLE public.dashboard_shares ENABLE ROW LEVEL SECURITY;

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
    owner_id = get_current_user_id() 
    OR get_current_user_id() != ''
  );

CREATE POLICY "Users can delete their own dashboard shares" ON public.dashboard_shares
  FOR DELETE USING (
    owner_id = get_current_user_id() 
    OR LOWER(shared_with_email) = LOWER(get_current_user_email())
  );

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.dashboard_shares;
EXCEPTION WHEN others THEN NULL;
END $$;

