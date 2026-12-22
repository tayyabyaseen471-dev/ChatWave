import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const isConfigured = Boolean(url && key);

// "Remember me": persistent (localStorage) or per-tab (sessionStorage) session storage.
const REMEMBER_KEY = 'cw_remember';
const pick = () => (typeof localStorage !== 'undefined' && localStorage.getItem(REMEMBER_KEY) === '0' ? sessionStorage : localStorage);
const other = (s) => (s === localStorage ? sessionStorage : localStorage);
const storage = {
  getItem: (k) => pick().getItem(k) ?? other(pick()).getItem(k),
  setItem: (k, v) => { pick().setItem(k, v); other(pick()).removeItem(k); },
  removeItem: (k) => { localStorage.removeItem(k); sessionStorage.removeItem(k); },
};
export const setRemember = (remember) => localStorage.setItem(REMEMBER_KEY, remember ? '1' : '0');

// Only the public anon key lives in the browser. The service-role key never does (SEC-08).
export const supabase = createClient(url || 'http://localhost:54321', key || 'missing-key', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storage },
  realtime: { params: { eventsPerSecond: 10 } },
});
