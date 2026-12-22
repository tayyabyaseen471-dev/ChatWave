import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supabase, setRemember } from '../lib/supabase.js';
import { api } from '../lib/api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isPlatformAdmin, setIsPlatformAdmin] = useState(false);
  const [adminChecked, setAdminChecked] = useState(false);
  const user = session?.user ?? null;

  // Session persistence + refresh are handled by supabase-js; we only mirror its state.
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setLoading(false); });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => sub.subscription.unsubscribe();
  }, []);

  const loadProfile = useCallback(async (uid) => {
    const { data } = await supabase.from('profiles').select('id,email,display_name,avatar_url,status').eq('id', uid).maybeSingle();
    setProfile(data);
    return data;
  }, []);

  // Load profile (and operator flag) after the auth callback has returned, never inside it.
  useEffect(() => {
    let cancelled = false;
    setAdminChecked(false);
    if (!user?.id) { setProfile(null); setIsPlatformAdmin(false); return undefined; }
    (async () => {
      const p = await loadProfile(user.id);
      if (cancelled) return;
      if (p && p.status !== 'active') { await supabase.auth.signOut(); return; } // FR-05
      try {
        const me = await api('/me');
        if (!cancelled) setIsPlatformAdmin(Boolean(me.isPlatformAdmin));
      } catch { if (!cancelled) setIsPlatformAdmin(false); }
      if (!cancelled) setAdminChecked(true);
    })();
    return () => { cancelled = true; };
  }, [user?.id, loadProfile]);

  const value = useMemo(() => ({
    session, user, profile, loading, isPlatformAdmin, adminChecked,
    signIn: async (email, password, remember = true) => {
      setRemember(remember);
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
    },
    signUp: async (email, password, displayName) => {
      setRemember(true);
      const { data, error } = await supabase.auth.signUp({
        email, password,
        options: { data: { display_name: displayName }, emailRedirectTo: `${window.location.origin}/signin` },
      });
      if (error) throw error;
      // With e-mail confirmation on, an already-registered address returns a user with no identities.
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        const e = new Error('already_registered'); e.code = 'already_registered'; throw e;
      }
      return { needsVerification: !data.session };
    },
    signInWithProvider: async (provider) => {
      setRemember(true);
      const { error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo: `${window.location.origin}/` } });
      if (error) throw error;
    },
    resendVerification: async (email) => {
      const { error } = await supabase.auth.resend({ type: 'signup', email });
      if (error) throw error;
    },
    signOut: async () => { await supabase.auth.signOut(); },
    requestPasswordReset: async (email) => {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
      if (error) throw error;
    },
    updatePassword: async (password) => {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
    },
    updateProfile: async (patch) => {
      const { error } = await supabase.from('profiles').update(patch).eq('id', user.id);
      if (error) throw error;
      await loadProfile(user.id);
    },
  }), [session, user, profile, loading, isPlatformAdmin, adminChecked, loadProfile]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
