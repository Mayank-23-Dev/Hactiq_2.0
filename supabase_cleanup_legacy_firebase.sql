-- ==============================================================================
-- Option A: Remove ONLY legacy Firebase-era orphaned rows (non-UUID IDs)
-- Preserves ALL Supabase Auth UUID accounts (auth.users & profiles) and new data.
-- Foreign keys use ON DELETE CASCADE, so deleting non-UUID profiles removes their
-- orphaned boards, goals, habits, checklists, templates, tasks, and preferences.
-- ==============================================================================

-- 1. Preview how many legacy Firebase profiles will be removed (safe check)
SELECT id, email, name
FROM public.profiles
WHERE id !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';

-- 2. Delete legacy Firebase-era profiles (cascades to all linked app tables)
DELETE FROM public.profiles
WHERE id !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';

-- 3. Clean up any legacy dashboard_shares rows if table exists
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'dashboard_shares'
  ) THEN
    DELETE FROM public.dashboard_shares
    WHERE owner_id::text !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';
  END IF;
END $$;
