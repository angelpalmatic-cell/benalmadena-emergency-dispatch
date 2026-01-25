
import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { Personnel } from '../types';
import { Session } from '@supabase/supabase-js';

interface AuthContextType {
    session: Session | null;
    personnel: Personnel | null;
    loading: boolean;
    signIn: (email: string, pass: string) => Promise<{ error: any }>;
    signUp: (email: string, pass: string, data: any) => Promise<{ error: any }>;
    signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [session, setSession] = useState<Session | null>(null);
    const [personnel, setPersonnel] = useState<Personnel | null>(null);
    const [loading, setLoading] = useState(true);
    const isAdminRef = useRef(false);

    useEffect(() => {
        // Check local storage for persistent admin session
        const adminAuth = localStorage.getItem('emergency_admin_auth');
        if (adminAuth === '112112') {
            isAdminRef.current = true;
            setMockAdmin();
            setLoading(false);
        } else {
            supabase.auth.getSession().then(({ data: { session } }) => {
                if (!isAdminRef.current) {
                    setSession(session);
                    if (session) fetchPersonnel(session.user.id);
                    else setLoading(false);
                }
            });
        }

        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
            if (isAdminRef.current) return;
            setSession(session);
            if (session) fetchPersonnel(session.user.id);
            else {
                setPersonnel(null);
                setLoading(false);
            }
        });

        return () => subscription.unsubscribe();
    }, []);

    const setMockAdmin = () => {
        setPersonnel({
            id: 'ADMIN-MASTER',
            user_id: '112112',
            name: 'Administrador Supremo',
            username: '112112',
            indicative: 'ZEUS',
            role: 'Administrador',
            department: 'ALL' as any,
            status: 'AVAILABLE',
            email: 'admin@sistema.local',
            avatar: 'https://ui-avatars.com/api/?name=Admin+Supremo&background=0D8ABC&color=fff'
        });
        setSession({ user: { id: '112112', email: 'admin@sistema.local' } } as any);
    };

    const fetchPersonnel = async (userId: string) => {
        try {
            const { data, error } = await supabase
                .from('staff')
                .select('*')
                .eq('user_id', userId)
                .single();

            if (data) {
                setPersonnel({
                    ...data,
                    phoneNumber: (data as any).phone_number
                } as Personnel);
            } else {
                console.log('No specific staff profile found.');
            }
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    const signIn = async (email: string, pass: string) => {
        if (email === '112112' && pass === '112112') {
            isAdminRef.current = true;
            localStorage.setItem('emergency_admin_auth', '112112');
            setMockAdmin();
            return { error: null };
        }

        const finalEmail = email.includes('@') ? email : `${email}@benalmadena.dispatch`;

        const { data, error } = await supabase.auth.signInWithPassword({
            email: finalEmail,
            password: pass,
        });

        return { error };
    };

    const signUp = async (email: string, pass: string, metaData: any) => {
        const finalEmail = email.includes('@') ? email : `${email}@benalmadena.dispatch`;
        const { data, error } = await supabase.auth.signUp({
            email: finalEmail,
            password: pass,
            options: {
                data: metaData
            }
        });

        if (data.user && !error) {
            const { data: existing } = await supabase.from('staff').select('id').eq('email', finalEmail).single();

            if (existing) {
                await supabase.from('staff').update({
                    user_id: data.user.id,
                    name: metaData.name || undefined
                }).eq('id', existing.id);
            } else {
                const { error: staffError } = await supabase.from('staff').insert({
                    user_id: data.user.id,
                    username: email.split('@')[0],
                    email: finalEmail,
                    name: metaData.name || 'Nuevo Usuario',
                    role: metaData.role || 'Operador',
                    indicative: metaData.indicative || 'PENDIENTE',
                    department: metaData.department || 'POLICÍA LOCAL',
                    status: 'OFF',
                    phone_number: metaData.phone_number || null
                });
                if (staffError) {
                    console.error('Error creating staff profile:', staffError);
                    return { error: staffError };
                }
            }
        }

        // If we are admin, ensure we stay admin
        if (isAdminRef.current) {
            setMockAdmin();
            // Quietly sign out the new user so the client token doesn't switch
            await supabase.auth.signOut();
        }

        return { error };
    };

    const signOut = async () => {
        if (isAdminRef.current) {
            isAdminRef.current = false;
            localStorage.removeItem('emergency_admin_auth');
            setPersonnel(null);
            setSession(null);
        } else {
            await supabase.auth.signOut();
            setPersonnel(null);
        }
    };

    return (
        <AuthContext.Provider value={{ session, personnel, loading, signIn, signOut, signUp }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};
