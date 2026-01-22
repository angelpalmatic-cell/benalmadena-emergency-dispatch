
import { createClient } from '@supabase/supabase-js';

const url = 'https://xstvdxkpaqirmrxopccb.supabase.co';
const key = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhzdHZkeGtwYXFpcm1yeG9wY2NiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjkxMDAzNzIsImV4cCI6MjA4NDY3NjM3Mn0.aZuUjIuVUpBCSQFAuh2CsswB8g_RkUvgwlavAdGbZl8';

const supabase = createClient(url, key);

async function testSignUp() {
    console.log('Testing SignUp process...');

    const email = `testuser_${Date.now()}@benalmadena.dispatch`;
    const password = 'password123';

    console.log(`Attempting to sign up user: ${email}`);

    const { data, error } = await supabase.auth.signUp({
        email,
        password,
    });

    if (error) {
        console.error('❌ SignUp Error:', error);
    } else {
        console.log('✅ SignUp Success:', data);
        if (data.user && data.user.identities && data.user.identities.length === 0) {
            console.warn('⚠️ WARNING: User created but no identities returned. This usually means the user already exists OR Email Confirmation is required and the user is not active yet.');
        }
        if (data.session === null) {
            console.warn('⚠️ WARNING: Session is null. Email confirmation is likely enabled in Supabase project settings. The user cannot login until confirmed.');
        }
    }
}

testSignUp();
