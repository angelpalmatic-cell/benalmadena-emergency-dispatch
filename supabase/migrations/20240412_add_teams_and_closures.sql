-- Create table for Road Closures
CREATE TABLE IF NOT EXISTS public.road_closures (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name TEXT NOT NULL,
    coords JSONB NOT NULL, -- Central point [lat, lng]
    path JSONB DEFAULT NULL, -- Optional array of points for the full street [[lat, lng], ...]
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Ensure RLS is active and permissive
ALTER TABLE road_closures ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public Full Access" ON road_closures;
CREATE POLICY "Public Full Access" ON road_closures FOR ALL USING (true) WITH CHECK (true);

-- Create table for Teams
CREATE TABLE IF NOT EXISTS public.teams (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name TEXT NOT NULL,
    members JSONB DEFAULT '[]', -- Array of staff IDs
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public Full Access" ON teams;
CREATE POLICY "Public Full Access" ON teams FOR ALL USING (true) WITH CHECK (true);

-- Support for GPS updates (Staff table)
ALTER TABLE public.staff ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public Update GPS" ON public.staff;
CREATE POLICY "Public Update GPS" ON public.staff FOR UPDATE USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Public Read Staff" ON public.staff;
CREATE POLICY "Public Read Staff" ON public.staff FOR SELECT USING (true);

-- Enable Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE road_closures;
ALTER PUBLICATION supabase_realtime ADD TABLE teams;
ALTER PUBLICATION supabase_realtime ADD TABLE staff;
