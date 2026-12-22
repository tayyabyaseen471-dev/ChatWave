import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../lib/supabase.js';
import { friendly } from '../lib/errors.js';
import { useAuth } from './AuthContext.jsx';

const ChatContext = createContext(null);
export const useChat = () => useContext(ChatContext);

const PAGE = 30;
const TYPING_TTL = 4000;
const byTime = (a, b) => (a.created_at === b.created_at ? (a.id < b.id ? -1 : 1) : a.created_at < b.created_at ? -1 : 1);
const isLocal = (m) => Boolean(m._state);

/** Server rows sorted + local pending/failed messages kept at the end (safe-retry state, FR-26). */
function merge(items, incoming) {
  const map = new Map(items.filter((m) => !isLocal(m)).map((m) => [m.id, m]));
  for (const m of incoming) map.set(m.id, m);
  const serverRows = [...map.values()];
  const clientIds = new Set(serverRows.map((m) => m.client_id));
  const locals = items.filter((m) => isLocal(m) && !clientIds.has(m.client_id));
  return [...serverRows.sort(byTime), ...locals];
}

export function ChatProvider({ workspaceId, activeConversationId, children }) {
  const { user } = useAuth();
  const me = user?.id;

  const [conversations, setConversations] = useState([]);
  const [convStatus, setConvStatus] = useState('loading'); // loading | ready | error
  const [convError, setConvError] = useState(null);
  const [people, setPeople] = useState({});
  const [threads, setThreads] = useState({});
  const [convMembers, setConvMembers] = useState({});
  const [typing, setTyping] = useState({});
  const [online, setOnline] = useState([]);
  const [connection, setConnection] = useState('connecting');

  const convRef = useRef([]); convRef.current = conversations;
  const threadsRef = useRef({}); threadsRef.current = threads;
  const activeRef = useRef(activeConversationId); activeRef.current = activeConversationId;
  const typingChannel = useRef(null);
  const typingReady = useRef(false);
  const lastTypingSent = useRef(0);
  const hadDisconnect = useRef(false);

  const setThread = useCallback((id, updater) => {
    setThreads((prev) => ({ ...prev, [id]: updater(prev[id] ?? { items: [], hasMore: false, status: 'idle', error: null }) }));
  }, []);

  // ------------------------------------------------------------------ loading
  const loadConversations = useCallback(async () => {
    const { data, error } = await supabase.rpc('list_conversations', { p_workspace: workspaceId });
    if (error) { setConvError(friendly(error)); setConvStatus('error'); return; }
    setConversations(data ?? []);
    setConvError(null);
    setConvStatus('ready');
  }, [workspaceId]);

  const loadPeople = useCallback(async () => {
    const { data } = await supabase.from('workspace_members').select('user_id,role,profiles(id,display_name,email)').eq('workspace_id', workspaceId);
    setPeople(Object.fromEntries((data ?? []).filter((r) => r.profiles).map((r) => [r.user_id, { id: r.user_id, role: r.role, display_name: r.profiles.display_name, email: r.profiles.email }])));
  }, [workspaceId]);

  const markRead = useCallback(async (convId) => {
    setConversations((prev) => prev.map((c) => (c.id === convId && Number(c.unread_count) ? { ...c, unread_count: 0 } : c)));
    await supabase.rpc('mark_read', { p_conversation: convId });
  }, []);

  const fetchLatest = useCallback(async (convId) => {
    const { data, error } = await supabase.from('messages').select('*').eq('conversation_id', convId)
      .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(PAGE);
    if (error) { setThread(convId, (t) => ({ ...t, status: 'error', error: friendly(error) })); return; }
    const rows = [...data].reverse();
    setThread(convId, (t) => ({ ...t, items: merge(t.items, rows), hasMore: t.status === 'ready' ? t.hasMore : data.length === PAGE, status: 'ready', error: null }));
  }, [setThread]);

  const loadOlder = useCallback(async (convId) => {
    const t = threadsRef.current[convId];
    const oldest = t?.items.find((m) => !isLocal(m));
    if (!oldest) return;
    const { data, error } = await supabase.from('messages').select('*').eq('conversation_id', convId)
      .or(`created_at.lt.${oldest.created_at},and(created_at.eq.${oldest.created_at},id.lt.${oldest.id})`)
      .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(PAGE);
    if (error) { setThread(convId, (x) => ({ ...x, error: friendly(error) })); return; }
    setThread(convId, (x) => ({ ...x, items: merge(x.items, [...data].reverse()), hasMore: data.length === PAGE, error: null }));
  }, [setThread]);

  const loadConvMembers = useCallback(async (convId) => {
    const { data } = await supabase.from('conversation_members').select('user_id,role,profiles(display_name,email)').eq('conversation_id', convId);
    setConvMembers((p) => ({ ...p, [convId]: (data ?? []).map((r) => ({ user_id: r.user_id, role: r.role, display_name: r.profiles?.display_name ?? 'Unknown', email: r.profiles?.email })) }));
  }, []);

  // Open conversation: history + members + mark read.
  useEffect(() => {
    if (!activeConversationId) return;
    const id = activeConversationId;
    if (!threadsRef.current[id] || threadsRef.current[id].status !== 'ready') {
      setThread(id, (t) => ({ ...t, status: 'loading' }));
    }
    fetchLatest(id);
    loadConvMembers(id);
    markRead(id);
  }, [activeConversationId, fetchLatest, loadConvMembers, markRead, setThread]);

  useEffect(() => { setConvStatus('loading'); setThreads({}); loadConversations(); loadPeople(); }, [loadConversations, loadPeople]);

  // --------------------------------------------------------- realtime: data
  const reconcile = useCallback(async () => {
    await loadConversations();
    if (activeRef.current) await fetchLatest(activeRef.current); // FR-34: reconcile with persisted history
  }, [loadConversations, fetchLatest]);

  const applyServerMessage = useCallback((row) => {
    const conv = convRef.current.find((c) => c.id === row.conversation_id);
    if (!conv) return;
    if (threadsRef.current[row.conversation_id]) {
      setThread(row.conversation_id, (t) => ({ ...t, items: merge(t.items, [row]) }));
    }
    setTyping((p) => { const c = { ...(p[row.conversation_id] ?? {}) }; delete c[row.sender_id]; return { ...p, [row.conversation_id]: c }; });
    const isActive = activeRef.current === row.conversation_id && document.visibilityState === 'visible';
    const fromOther = row.sender_id !== me;
    setConversations((prev) => prev.map((c) => (c.id === row.conversation_id ? {
      ...c, last_message_at: row.created_at, last_message_body: row.body, last_message_sender: row.sender_id, last_message_deleted: false,
      unread_count: fromOther && !isActive ? Number(c.unread_count) + 1 : c.unread_count,
    } : c)).sort((a, b) => new Date(b.last_message_at ?? 0) - new Date(a.last_message_at ?? 0)));
    if (fromOther && isActive) markRead(row.conversation_id);
  }, [me, markRead, setThread]);

  const applyServerUpdate = useCallback((row) => {
    if (threadsRef.current[row.conversation_id]) setThread(row.conversation_id, (t) => ({ ...t, items: merge(t.items, [row]) }));
    setConversations((prev) => prev.map((c) => (c.id === row.conversation_id && c.last_message_at === row.created_at
      ? { ...c, last_message_body: row.body, last_message_deleted: Boolean(row.deleted_at) } : c)));
  }, [setThread]);

  useEffect(() => {
    if (!me || !workspaceId) return undefined;
    let reloadTimer;
    const reloadSoon = () => { clearTimeout(reloadTimer); reloadTimer = setTimeout(loadConversations, 250); };
    hadDisconnect.current = false;
    const ch = supabase.channel(`chat:${workspaceId}:${me}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (p) => applyServerMessage(p.new))
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages' }, (p) => applyServerUpdate(p.new))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'conversations' }, reloadSoon)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'conversation_members', filter: `user_id=eq.${me}` }, reloadSoon)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'workspace_members', filter: `workspace_id=eq.${workspaceId}` }, () => { loadPeople(); reloadSoon(); })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setConnection('connected');
          if (hadDisconnect.current) { hadDisconnect.current = false; reconcile(); }
        } else if (['CHANNEL_ERROR', 'TIMED_OUT', 'CLOSED'].includes(status)) {
          hadDisconnect.current = true;
          setConnection(navigator.onLine ? 'reconnecting' : 'offline');
        }
      });
    const onOnline = () => { hadDisconnect.current = true; reconcile(); };
    const onOffline = () => { hadDisconnect.current = true; setConnection('offline'); };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      clearTimeout(reloadTimer);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      supabase.removeChannel(ch); // no duplicate listeners after reconnect / workspace switch
    };
  }, [me, workspaceId, applyServerMessage, applyServerUpdate, loadConversations, loadPeople, reconcile]);

  // Mark as read when the tab becomes visible again.
  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === 'visible' && activeRef.current) markRead(activeRef.current); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [markRead]);

  // ------------------------------------------------- realtime: presence (FR-31)
  useEffect(() => {
    if (!me || !workspaceId) return undefined;
    const ch = supabase.channel(`ws:${workspaceId}`, { config: { private: true, presence: { key: me } } });
    ch.on('presence', { event: 'sync' }, () => setOnline(Object.keys(ch.presenceState())));
    ch.subscribe((status) => { if (status === 'SUBSCRIBED') ch.track({ online_at: new Date().toISOString() }); });
    return () => { ch.untrack(); supabase.removeChannel(ch); setOnline([]); };
  }, [me, workspaceId]);

  // ------------------------------------------------ realtime: typing (FR-32/33)
  useEffect(() => {
    typingReady.current = false;
    if (!me || !activeConversationId) return undefined;
    const convId = activeConversationId;
    const ch = supabase.channel(`conv:${convId}`, { config: { private: true, broadcast: { self: false } } });
    ch.on('broadcast', { event: 'typing' }, ({ payload }) => {
      if (!payload?.user_id || payload.user_id === me) return;
      setTyping((p) => ({ ...p, [convId]: { ...(p[convId] ?? {}), [payload.user_id]: Date.now() + TYPING_TTL } }));
    });
    ch.subscribe((status) => { typingReady.current = status === 'SUBSCRIBED'; });
    typingChannel.current = ch;
    return () => { typingReady.current = false; typingChannel.current = null; supabase.removeChannel(ch); };
  }, [me, activeConversationId]);

  useEffect(() => {
    const t = setInterval(() => {
      setTyping((prev) => {
        const now = Date.now(); let changed = false; const next = {};
        for (const [cid, users] of Object.entries(prev)) {
          const keep = Object.fromEntries(Object.entries(users).filter(([, exp]) => exp > now));
          if (Object.keys(keep).length !== Object.keys(users).length) changed = true;
          next[cid] = keep;
        }
        return changed ? next : prev;
      });
    }, 1000);
    return () => clearInterval(t);
  }, []);

  const notifyTyping = useCallback(() => {
    const now = Date.now();
    if (!typingReady.current || now - lastTypingSent.current < 2000) return;
    lastTypingSent.current = now;
    typingChannel.current?.send({ type: 'broadcast', event: 'typing', payload: { user_id: me } });
  }, [me]);

  // ----------------------------------------------------------------- actions
  const attemptSend = useCallback(async (convId, local) => {
    const { data, error } = await supabase.from('messages').insert({ conversation_id: convId, sender_id: me, body: local.body, client_id: local.client_id }).select().single();
    if (!error) { setThread(convId, (t) => ({ ...t, items: merge(t.items.filter((m) => m.id !== local.id), [data]) })); return; }
    if (error.code === '23505') { // already stored by an earlier attempt: reuse it instead of duplicating
      const { data: existing } = await supabase.from('messages').select('*').eq('conversation_id', convId).eq('sender_id', me).eq('client_id', local.client_id).maybeSingle();
      if (existing) { setThread(convId, (t) => ({ ...t, items: merge(t.items.filter((m) => m.id !== local.id), [existing]) })); return; }
    }
    setThread(convId, (t) => ({ ...t, items: t.items.map((m) => (m.id === local.id ? { ...m, _state: 'failed', _error: friendly(error, 'Message not sent.') } : m)) }));
  }, [me, setThread]);

  const sendMessage = useCallback((convId, text) => {
    const body = text.trim();
    if (!body) return;
    const client_id = crypto.randomUUID();
    const local = { id: `local-${client_id}`, client_id, conversation_id: convId, sender_id: me, body, created_at: new Date().toISOString(), _state: 'sending' };
    setThread(convId, (t) => ({ ...t, items: [...t.items, local] }));
    attemptSend(convId, local);
  }, [me, attemptSend, setThread]);

  const retryMessage = useCallback((convId, localId) => {
    const local = threadsRef.current[convId]?.items.find((m) => m.id === localId);
    if (!local) return;
    setThread(convId, (t) => ({ ...t, items: t.items.map((m) => (m.id === localId ? { ...m, _state: 'sending', _error: null } : m)) }));
    attemptSend(convId, local); // same client_id -> idempotent
  }, [attemptSend, setThread]);

  const discardMessage = useCallback((convId, localId) => {
    setThread(convId, (t) => ({ ...t, items: t.items.filter((m) => m.id !== localId) }));
  }, [setThread]);

  const editMessage = useCallback(async (msg, body) => {
    const { data, error } = await supabase.rpc('edit_message', { p_message: msg.id, p_body: body });
    if (error) throw new Error(friendly(error));
    applyServerUpdate(data);
  }, [applyServerUpdate]);

  const deleteMessage = useCallback(async (msg) => {
    const { data, error } = await supabase.rpc('delete_message', { p_message: msg.id });
    if (error) throw new Error(friendly(error));
    applyServerUpdate(data);
  }, [applyServerUpdate]);

  const openDirect = useCallback(async (userId) => {
    const { data, error } = await supabase.rpc('create_direct_conversation', { p_workspace: workspaceId, p_other: userId });
    if (error) throw new Error(friendly(error));
    await loadConversations();
    return data;
  }, [workspaceId, loadConversations]);

  const createGroup = useCallback(async (title, memberIds) => {
    const { data, error } = await supabase.rpc('create_group', { p_workspace: workspaceId, p_title: title, p_members: memberIds });
    if (error) throw new Error(friendly(error));
    await loadConversations();
    return data;
  }, [workspaceId, loadConversations]);

  const addToGroup = useCallback(async (convId, userId) => {
    const { error } = await supabase.rpc('add_conversation_member', { p_conversation: convId, p_user: userId });
    if (error) throw new Error(friendly(error));
    await loadConvMembers(convId);
  }, [loadConvMembers]);

  const removeFromGroup = useCallback(async (convId, userId) => {
    const { error } = await supabase.rpc('remove_conversation_member', { p_conversation: convId, p_user: userId });
    if (error) throw new Error(friendly(error));
    await Promise.all([loadConvMembers(convId), loadConversations()]);
  }, [loadConvMembers, loadConversations]);

  const value = useMemo(() => ({
    workspaceId, me, conversations, convStatus, convError, people, threads, convMembers, typing, online, connection,
    reloadConversations: loadConversations, loadOlder, retryThread: fetchLatest,
    sendMessage, retryMessage, discardMessage, editMessage, deleteMessage, notifyTyping,
    openDirect, createGroup, addToGroup, removeFromGroup,
  }), [workspaceId, me, conversations, convStatus, convError, people, threads, convMembers, typing, online, connection,
    loadConversations, loadOlder, fetchLatest, sendMessage, retryMessage, discardMessage, editMessage, deleteMessage, notifyTyping,
    openDirect, createGroup, addToGroup, removeFromGroup]);

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}
