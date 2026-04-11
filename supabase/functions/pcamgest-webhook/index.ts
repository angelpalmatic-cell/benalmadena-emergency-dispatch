import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
  const supabase = createClient(supabaseUrl, supabaseAnonKey);

  try {
    const data = await req.json();
    // PCAMGEST webhook integration
    // payload should contain: { "indicative": "LIMA-1", "lat": 36.595, "lon": -4.52 }
    const { indicative, user_id, lat, lon, lng } = data;
    const targetIndicative = indicative || user_id;
    const targetLat = lat;
    const targetLng = lon || lng;

    if (!targetIndicative || targetLat == null || targetLng == null) {
      return new Response(JSON.stringify({ error: 'Missing parameters. Requires indicative, lat, lon' }), { status: 400 });
    }

    const { error } = await supabase.from('staff').update({
       lastCoords: [targetLat, targetLng]
    }).eq('indicative', targetIndicative);

    if (error) throw error;

    return new Response(JSON.stringify({ success: true, message: "PCAMGEST location synced" }), {
      headers: { 'Content-Type': 'application/json' },
      status: 200
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: { 'Content-Type': 'application/json' } });
  }
});
