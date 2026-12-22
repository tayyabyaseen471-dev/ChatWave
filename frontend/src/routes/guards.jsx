import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext.jsx';
import Loading from '../components/Loading.jsx';

// SEC-01: protected areas require a verified session. (Real enforcement is RLS + backend; this is navigation only.)
export function ProtectedRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Loading label="Checking your session…" />;
  if (!user) return <Navigate to="/signin" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

export function PublicOnlyRoute() {
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  if (user) return <Navigate to="/" replace />;
  return <Outlet />;
}

// Hiding the UI is not the security control: the backend re-verifies platform_admins on every /api/platform request.
export function PlatformRoute() {
  const { isPlatformAdmin, adminChecked } = useAuth();
  if (!adminChecked) return <Loading />;
  if (!isPlatformAdmin) return <Navigate to="/" replace />;
  return <Outlet />;
}
