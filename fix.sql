-- 1. Create or replace the user-id helper function (decodes Firebase UID from JWT or HTTP headers)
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

-- 2. Update the profiles table RLS policy to support the x-user-id header fallback
DROP POLICY IF EXISTS "Users can manage their own profiles" ON public.profiles;
CREATE POLICY "Users can manage their own profiles" ON public.profiles
    FOR ALL USING (id = get_current_user_id()) WITH CHECK (id = get_current_user_id());

-- 3. Recreate the checklists table with correct foreign keys
DROP TABLE IF EXISTS public.checklists CASCADE;

CREATE TABLE public.checklists (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    due_date TEXT NOT NULL, -- YYYY-MM-DD
    assignee TEXT,
    items JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- 4. Enable Row Level Security (RLS) on checklists
ALTER TABLE public.checklists ENABLE ROW LEVEL SECURITY;

-- 5. Define checklists owner policy
DROP POLICY IF EXISTS "Users can manage their own checklists" ON public.checklists;
CREATE POLICY "Users can manage their own checklists" ON public.checklists
    FOR ALL USING (user_id = get_current_user_id()) WITH CHECK (user_id = get_current_user_id());

-- 6. Grant read/write access privileges on checklists to Supabase API roles
GRANT ALL ON public.checklists TO anon;
GRANT ALL ON public.checklists TO authenticated;
GRANT ALL ON public.checklists TO service_role;

-- 7. Add Performance Index
CREATE INDEX IF NOT EXISTS idx_checklists_user ON public.checklists(user_id);

-- 8. Add checklists to Supabase Realtime Publication
ALTER PUBLICATION supabase_realtime ADD TABLE public.checklists;
