
import { createClient } from '@supabase/supabase-js';

const url = 'https://xstvdxkpaqirmrxopccb.supabase.co';
const key = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhzdHZkeGtwYXFpcm1yeG9wY2NiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjkxMDAzNzIsImV4cCI6MjA4NDY3NjM3Mn0.aZuUjIuVUpBCSQFAuh2CsswB8g_RkUvgwlavAdGbZl8';

const supabase = createClient(url, key);

async function testInsert() {
    console.log('Testing connection and RLS...');

    // List
    const { data: list, error: listError } = await supabase.from('staff').select('*').limit(1);
    if (listError) {
        console.error('❌ SELECT Error:', listError);
    } else {
        console.log('✅ SELECT Success. Access is working.');
        if (list.length > 0) console.log('Sample row:', list[0]);
    }

    // Insert Mock
    // Note: This SHOULD fail with Foreign Key violation if RLS is effectively allowing write.
    // If it fails with RLS policy error, we know permissions are wrong.
    const dummyId = '00000000-0000-0000-0000-000000000000';
    console.log('Attempting INSERT with dummy UUID...');

    const { data, error } = await supabase.from('staff').insert({
        user_id: dummyId,
        name: 'Debug User',
        email: 'debug@test.com',
        indicative: 'DEBUG-1',
        role: 'Operador',
        department: 'POLICÍA LOCAL',
        status: 'OFF'
    }).select();

    if (error) {
        console.error('⚠️ INSERT Result:', error);
    } else {
        console.log('✅ INSERT Success (Unexpected for dummy UUID). Data:', data);
        await supabase.from('staff').delete().eq('indicative', 'DEBUG-1');
    }
}

testInsert();
