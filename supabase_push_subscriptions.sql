-- ==============================================================================
-- Migration: Push Subscriptions Table and RLS Policies
-- Execute in Supabase SQL Editor to support background Web Push Notifications
-- ==============================================================================

-- 1. Create table for storing Web Push Subscriptions per user & device
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    endpoint TEXT NOT NULL UNIQUE,
    p256dh TEXT NOT NULL,
    auth TEXT NOT NULL,
    user_agent TEXT DEFAULT '',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- 2. Index user_id for fast lookup when querying subscriptions to send notifications
CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user_id ON public.push_subscriptions(user_id);

-- 3. Grant table permissions to standard roles
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.push_subscriptions TO anon, authenticated, service_role;

-- 4. Enable Row Level Security (RLS)
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

-- 5. RLS Policies
DROP POLICY IF EXISTS "Users can view their own push subscriptions" ON public.push_subscriptions;
DROP POLICY IF EXISTS "Users can insert their own push subscriptions" ON public.push_subscriptions;
DROP POLICY IF EXISTS "Users can update their own push subscriptions" ON public.push_subscriptions;
DROP POLICY IF EXISTS "Users can delete their own push subscriptions" ON public.push_subscriptions;

-- SELECT policy: Users can see only their own device subscriptions
CREATE POLICY "Users can view their own push subscriptions" ON public.push_subscriptions
    FOR SELECT USING (
        user_id = get_current_user_id()
    );

-- INSERT policy: Users can insert their own subscriptions
CREATE POLICY "Users can insert their own push subscriptions" ON public.push_subscriptions
    FOR INSERT WITH CHECK (
        user_id = get_current_user_id()
    );

-- UPDATE policy: Users can update their own subscriptions
CREATE POLICY "Users can update their own push subscriptions" ON public.push_subscriptions
    FOR UPDATE USING (
        user_id = get_current_user_id()
    );

-- DELETE policy: Users can delete their own subscriptions
CREATE POLICY "Users can delete their own push subscriptions" ON public.push_subscriptions
    FOR DELETE USING (
        user_id = get_current_user_id()
    );

-- 6. Also ensure user_preferences has push_notifications column
ALTER TABLE public.user_preferences 
    ADD COLUMN IF NOT EXISTS push_notifications BOOLEAN DEFAULT FALSE;
