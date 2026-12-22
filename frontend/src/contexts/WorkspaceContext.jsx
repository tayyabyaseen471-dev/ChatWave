import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase.js';
import { useAuth } from './AuthContext.jsx';

const WorkspaceContext = createContext(null);
export const useWorkspaces = () => useContext(WorkspaceContext);
export const LAST_WS_KEY = 'cw_last_workspace';

/** Memberships (FR-10/13), pending invitations and the active workspace's plan + usage (FR-41..45). */
export function WorkspaceProvider({ children }) {
  const { user } = useAuth();
  const [memberships, setMemberships] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const refresh = useCallback(async () => {
    if (!user) { setMemberships([]); setInvitations([]); setLoading(false); return; }
    setError(null);
    const [m, inv] = await Promise.all([
      supabase.from('workspace_members').select('workspace_id,role,workspaces(id,name,slug,status,owner_id)').eq('user_id', user.id),
      supabase.rpc('my_pending_invitations'),
    ]);
    if (m.error) setError(m.error);
    setMemberships((m.data ?? []).filter((x) => x.workspaces).map((x) => ({ id: x.workspaces.id, role: x.role, name: x.workspaces.name, slug: x.workspaces.slug, status: x.workspaces.status })));
    setInvitations(inv.data ?? []);
    setLoading(false);
  }, [user]);

  useEffect(() => { setLoading(true); refresh(); }, [refresh]);

  // Membership changes (added/removed/role) arrive through Realtime and refresh the list.
  useEffect(() => {
    if (!user) return undefined;
    const ch = supabase.channel(`memberships:${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'workspace_members', filter: `user_id=eq.${user.id}` }, () => refresh())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user, refresh]);

  const value = useMemo(() => ({ memberships, invitations, loading, error, refresh }), [memberships, invitations, loading, error, refresh]);
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

/** Plan, limits and usage of one workspace. */
export function useSubscription(workspaceId) {
  const [state, setState] = useState({ loading: true, plan: null, subscription: null, usage: {}, plans: [], error: null });
  const load = useCallback(async () => {
    if (!workspaceId) return;
    const [sub, usage, plans] = await Promise.all([
      supabase.from('subscriptions').select('plan_id,status,current_period_end,cancel_at_period_end,plans(id,name,description,price_label,max_members,max_storage_mb)').eq('workspace_id', workspaceId).maybeSingle(),
      supabase.from('usage_records').select('metric,value').eq('workspace_id', workspaceId),
      supabase.from('plans').select('*').eq('is_active', true).order('sort_order'),
    ]);
    setState({
      loading: false,
      subscription: sub.data,
      plan: sub.data?.plans ?? null,
      usage: Object.fromEntries((usage.data ?? []).map((u) => [u.metric, Number(u.value)])),
      plans: plans.data ?? [],
      error: sub.error || usage.error || plans.error || null,
    });
  }, [workspaceId]);
  useEffect(() => { setState((s) => ({ ...s, loading: true })); load(); }, [load]);
  return { ...state, reload: load };
}
