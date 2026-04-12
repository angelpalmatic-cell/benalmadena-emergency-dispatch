-- Create table for Road Closures
CREATE TABLE IF NOT EXISTS public.road_closures (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name TEXT NOT NULL,
    coords JSONB NOT NULL, -- [lat, lng]
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create table for Teams
CREATE TABLE IF NOT EXISTS public.teams (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name TEXT NOT NULL,
    members JSONB DEFAULT '[]', -- Array of staff IDs
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable Realtime for these tables
ALTER PUBLICATION supabase_realtime ADD TABLE road_closures;
ALTER PUBLICATION supabase_realtime ADD TABLE teams;

-- RLS Policies (Assuming public access for simplicity in this demo, adjustment might be needed for production)
ALTER TABLE road_closures ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public Read" ON road_closures FOR SELECT USING (true);
CREATE POLICY "Public Insert" ON road_closures FOR INSERT WITH CHECK (true);
CREATE POLICY "Public Delete" ON road_closures FOR DELETE USING (true);

ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public Read" ON teams FOR SELECT USING (true);
CREATE POLICY "Public Insert" ON teams FOR INSERT WITH CHECK (true);
CREATE POLICY "Public Delete" ON teams FOR DELETE USING (true);
CREATE POLICY "Public Update" ON teams FOR UPDATE USING (true);
