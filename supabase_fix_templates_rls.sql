-- ==============================================================================
-- Fix: Lock down goal_templates so users ONLY see their own templates!
-- Run in Supabase Dashboard -> SQL Editor -> Run.
-- Share links continue to work securely via get_shared_template(share_code).
-- ==============================================================================

DROP POLICY IF EXISTS "Users can manage their own templates or view shared" ON public.goal_templates;
DROP POLICY IF EXISTS "Users can view own templates" ON public.goal_templates;

CREATE POLICY "Users can view own templates" ON public.goal_templates
    FOR SELECT USING (user_id = public.get_current_user_id());

DROP POLICY IF EXISTS "Users can view template items of accessible templates" ON public.goal_template_items;
DROP POLICY IF EXISTS "Users can view own template items" ON public.goal_template_items;

CREATE POLICY "Users can view own template items" ON public.goal_template_items
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.goal_templates
            WHERE goal_templates.id = goal_template_items.template_id
              AND goal_templates.user_id = public.get_current_user_id()
        )
    );

-- Safe RPC for opening an explicit share link (/template/share/:shareCode)
CREATE OR REPLACE FUNCTION public.get_shared_template(share_code_param TEXT)
RETURNS JSONB SECURITY DEFINER AS $$
DECLARE
    tpl RECORD;
    tpl_items JSONB;
BEGIN
    IF share_code_param IS NULL OR share_code_param = '' THEN
        RETURN NULL;
    END IF;

    SELECT id, name, description, due_date, share_code, items
    INTO tpl
    FROM public.goal_templates
    WHERE share_code = share_code_param
    LIMIT 1;

    IF tpl IS NULL THEN
        RETURN NULL;
    END IF;

    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', i.id,
        'template_id', i.template_id,
        'title', i.title,
        'category', i.category,
        'priority', i.priority,
        'notes', i.notes,
        'start_value', i.start_value,
        'target_value', i.target_value,
        'current_value', i.current_value,
        'unit', i.unit,
        'precision', i.precision
    )), '[]'::jsonb)
    INTO tpl_items
    FROM public.goal_template_items i
    WHERE i.template_id = tpl.id;

    RETURN jsonb_build_object(
        'id', tpl.id,
        'name', tpl.name,
        'description', tpl.description,
        'due_date', tpl.due_date,
        'share_code', tpl.share_code,
        'items', CASE WHEN jsonb_array_length(tpl_items) > 0 THEN tpl_items ELSE COALESCE(tpl.items, '[]'::jsonb) END
    );
END;
$$ LANGUAGE plpgsql;

GRANT EXECUTE ON FUNCTION public.get_shared_template(TEXT) TO anon, authenticated, service_role;
