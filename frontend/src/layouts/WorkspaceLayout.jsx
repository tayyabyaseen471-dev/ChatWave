import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useMatch, useParams } from 'react-router-dom';
import { LAST_WS_KEY, useWorkspaces } from '../contexts/WorkspaceContext.jsx';
import { ChatProvider } from '../contexts/ChatContext.jsx';
import Sidebar from '../components/Sidebar.jsx';
import Icon from '../components/Icon.jsx';
import Loading from '../components/Loading.jsx';

const ROLE_LABEL = { owner: 'Owner', admin: 'Admin', member: 'Member' };

export default function WorkspaceLayout() {
  const { workspaceId } = useParams();
  const { memberships, loading } = useWorkspaces();
  const location = useLocation();
  const convMatch = useMatch('/w/:workspaceId/c/:conversationId');
  const [navOpen, setNavOpen] = useState(false);
  const membership = memberships.find((m) => m.id === workspaceId);

  useEffect(() => { setNavOpen(false); }, [location.pathname]);
  useEffect(() => { if (membership) localStorage.setItem(LAST_WS_KEY, membership.id); }, [membership]);

  if (loading) return <Loading label="Loading workspace…" />;
  if (!membership) {
    return (
      <div className="center-screen">
        <div>
          <h1 style={{ color: 'var(--ink)' }}>No access to this workspace</h1>
          <p style={{ margin: '8px 0 20px' }}>It may not exist, or you are no longer a member.</p>
          <Link className="btn btn-primary" to="/">Back to ChatWave</Link>
        </div>
      </div>
    );
  }

  return (
    <ChatProvider key={workspaceId} workspaceId={workspaceId} activeConversationId={convMatch?.params.conversationId ?? null}>
      <div className={`shell ${navOpen ? 'nav-open' : ''}`}>
        <nav className="rail" aria-label="Primary">
          <span className="logo-mark" aria-hidden="true">C</span>
          <NavLink to={`/w/${workspaceId}`} end className={({ isActive }) => `rail-link ${isActive || convMatch ? 'active' : ''}`} aria-label="Conversations" title="Conversations"><Icon name="home" size={23} /></NavLink>
          <NavLink to={`/w/${workspaceId}/billing`} className={({ isActive }) => `rail-link ${isActive ? 'active' : ''}`} aria-label="Plan and billing" title="Plan & billing"><Icon name="billing" size={22} /></NavLink>
          <NavLink to={`/w/${workspaceId}/settings`} className={({ isActive }) => `rail-link ${isActive ? 'active' : ''}`} aria-label="Workspace settings" title="Workspace settings"><Icon name="settings" size={22} /></NavLink>
        </nav>
        <Sidebar workspace={membership} role={ROLE_LABEL[membership.role]} activeConversationId={convMatch?.params.conversationId ?? null} />
        <div className="scrim" onClick={() => setNavOpen(false)} />
        <div className="main">
          <Outlet context={{ openNav: () => setNavOpen(true), workspace: membership, role: membership.role }} />
        </div>
      </div>
    </ChatProvider>
  );
}
