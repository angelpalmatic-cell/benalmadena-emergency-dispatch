import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://xstvdxkpaqirmrxopccb.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhzdHZkeGtwYXFpcm1yeG9wY2NiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjkxMDAzNzIsImV4cCI6MjA4NDY3NjM3Mn0.aZuUjIuVUpBCSQFAuh2CsswB8g_RkUvgwlavAdGbZl8';
const supabase = createClient(supabaseUrl, supabaseKey);

async function testInsert() {
  const newIncident = {
    id: `INC-TEST`,
    type: 'Prueba',
    location: 'Test',
    coords: [36.595, -4.52],
    time: new Date().toISOString(),
    priority: 'P1',
    color: 'red',
    assigned_personnel: [],
    description: 'Test',
    phone: '123',
    timeline: [{
      time: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
      user: 'SALA',
      action: 'APERTURA DE INCIDENTE'
    }],
    created_at: new Date().toISOString()
  };

  const { data, error } = await supabase.from('incidents').insert(newIncident).select();
  if (error) {
    console.error('ERROR MESSAGE:', error.message);
    console.error('ERROR DETAILS:', error.details);
    console.error('ERROR HINT:', error.hint);
    console.error('ERROR CODE:', error.code);
  } else {
    console.log('Insert Success:', data);
    // Cleanup
    await supabase.from('incidents').delete().eq('id', 'INC-TEST');
  }
}

testInsert();
