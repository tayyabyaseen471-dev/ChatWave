import { Navigate } from 'react-router-dom';
import { LAST_WS_KEY, useWorkspaces } from '../contexts/WorkspaceContext.jsx';
import Loading from '../components/Loading.jsx';

// FR-04: authenticated user -> workspace selection (last used / first) or workspace creation when onboarding is incomplete.
export default function HomeRedirect() {
  const { memberships, loading } = useWorkspaces();
  if (loading) return <Loading label="Loading your workspaces…" />;
  if (!memberships.length) return <Navigate to="/onboarding" replace />;
  const last = localStorage.getItem(LAST_WS_KEY);
  const target = memberships.find((m) => m.id === last && m.status !== 'closed') ?? memberships.find((m) => m.status !== 'closed') ?? memberships[0];
  return <Navigate to={`/w/${target.id}`} replace />;
}
