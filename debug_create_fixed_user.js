
import { createClient } from '@supabase/supabase-js';

const url = 'https://xstvdxkpaqirmrxopccb.supabase.co';
const key = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhzdHZkeGtwYXFpcm1yeG9wY2NiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjkxMDAzNzIsImV4cCI6MjA4NDY3NjM3Mn0.aZuUjIuVUpBCSQFAuh2CsswB8g_RkUvgwlavAdGbZl8';

const supabase = createClient(url, key);

async function createTestUser() {
    const email = 'test_monitor@benalmadena.dispatch';
    const password = 'testpassword123';

    console.log(`Creating user: ${email}`);

    // JOIN public.staff update/insert is NOT handled here, just pure Auth to test "Invalid Credentials" issue.
    // If we can login purely with Auth, then the issue is NOT "Invalid Credentials" but maybe RLS later.

    const { data, error } = await supabase.auth.signUp({
        email,
        password,
    });

    if (error) {
        console.error('❌ SignUp Error:', error.message);
    } else {
        console.log('✅ SignUp Success:', data.user?.id);
        console.log('   Confirmed:', data.user?.email_confirmed_at);

        if (!data.user?.email_confirmed_at && !data.session) {
            console.log('⚠️  User created but not confirmed. You MUST disable "Confirm Email" in Supabase Dashboard -> Authentication -> Providers -> Email for this to work immediately.');
        }
    }
}

createTestUser();
