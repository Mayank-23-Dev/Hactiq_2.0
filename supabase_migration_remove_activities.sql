-- ==============================================================================
-- Migration: Remove activities table and activity tracking from Supabase
-- Run this script in the Supabase SQL Editor (Dashboard -> SQL Editor -> New Query)
-- ==============================================================================

-- 1. Remove activities from Supabase Realtime publication if published
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 
    FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' 
      AND schemaname = 'public' 
      AND tablename = 'activities'
  ) THEN
    ALTER PUBLICATION supabase_realtime DROP TABLE public.activities;
    RAISE NOTICE 'Dropped activities table from supabase_realtime publication';
  END IF;
END $$;

-- 2. Drop RLS policies on activities
DROP POLICY IF EXISTS "Users can manage their own activities" ON public.activities;

-- 3. Drop performance indexes for activities
DROP INDEX IF EXISTS public.idx_activities_user;

-- 4. Drop the activities table itself
DROP TABLE IF EXISTS public.activities CASCADE;

-- Confirmation output
DO $$
BEGIN
  RAISE NOTICE 'Activities table and tracking successfully removed from Supabase.';
END $$;
