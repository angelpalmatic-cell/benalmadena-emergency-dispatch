
import { createClient } from '@supabase/supabase-js';

const url = 'https://xstvdxkpaqirmrxopccb.supabase.co';
const key = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhzdHZkeGtwYXFpcm1yeG9wY2NiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjkxMDAzNzIsImV4cCI6MjA4NDY3NjM3Mn0.aZuUjIuVUpBCSQFAuh2CsswB8g_RkUvgwlavAdGbZl8';

const supabase = createClient(url, key);

const email = process.argv[2];
const password = process.argv[3];

if (!email || !password) {
    console.error('Usage: node debug_login.js <email> <password>');
    process.exit(1);
}

async function testLogin() {
    console.log(`Attempting login for: ${email}`);

    // 1. Try to SignIn
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email,
        password
    });

    if (authError) {
        console.error('❌ Auth Error:', authError.message);
        console.error('   Details:', authError);
        return;
    }

    console.log('✅ Auth Success!');
    console.log('User ID:', authData.user.id);
    console.log('Email:', authData.user.email);
    console.log('Confirmed At:', authData.user.email_confirmed_at);

    if (!authData.user.email_confirmed_at) {
        console.warn('⚠️ WARNING: User is NOT verified. Supabase might prevent login depending on settings, or this is why the previous error happened.');
    }

    // 2. Try to fetch Staff profile (simulating what the app likely does)
    console.log('\nFetching Staff Profile from public.staff...');
    const { data: staffData, error: staffError } = await supabase
        .from('staff')
        .select('*')
        .eq('user_id', authData.user.id)
        .single();

    if (staffError) {
        console.error('❌ Database Error (fetching profile):', staffError.message);
        console.error('   Hint: If this is "Row not found" or permission denied, check RLS policies.');
    } else {
        console.log('✅ Profile Found:', staffData);
    }
}

testLogin();
