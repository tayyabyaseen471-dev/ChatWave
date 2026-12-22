import { Outlet, Route, Routes } from 'react-router-dom';
import { isConfigured } from './lib/supabase.js';
import ConfigMissing from './components/ConfigMissing.jsx';
import { AuthProvider } from './contexts/AuthContext.jsx';
import { WorkspaceProvider } from './contexts/WorkspaceContext.jsx';
import { ProtectedRoute, PlatformRoute, PublicOnlyRoute } from './routes/guards.jsx';
import HomeRedirect from './routes/HomeRedirect.jsx';
import WorkspaceLayout from './layouts/WorkspaceLayout.jsx';
import PlatformLayout from './layouts/PlatformLayout.jsx';
import SignIn from './pages/SignIn.jsx';
import ResetPassword from './pages/ResetPassword.jsx';
import Onboarding from './pages/Onboarding.jsx';
import Chat from './pages/Chat.jsx';
import Settings from './pages/Settings.jsx';
import Billing from './pages/Billing.jsx';
import Overview from './pages/platform/Overview.jsx';
import Customers from './pages/platform/Customers.jsx';
import ServiceHealth from './pages/platform/ServiceHealth.jsx';
import AuditLog from './pages/platform/AuditLog.jsx';
import SupportRequests from './pages/platform/SupportRequests.jsx';
import NotFound from './pages/NotFound.jsx';

export default function App() {
  if (!isConfigured) return <ConfigMissing />;
  return (
    <AuthProvider>
      <Routes>
        <Route element={<PublicOnlyRoute />}>
          <Route path="/signin" element={<SignIn />} />
        </Route>
        <Route path="/reset-password" element={<ResetPassword />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<WorkspaceProvider><RoutesWithWorkspaces /></WorkspaceProvider>}>
            <Route path="/" element={<HomeRedirect />} />
            <Route path="/onboarding" element={<Onboarding />} />
            <Route path="/w/:workspaceId" element={<WorkspaceLayout />}>
              <Route index element={<Chat />} />
              <Route path="c/:conversationId" element={<Chat />} />
              <Route path="settings" element={<Settings />} />
              <Route path="billing" element={<Billing />} />
            </Route>
          </Route>
          <Route element={<PlatformRoute />}>
            <Route path="/platform" element={<PlatformLayout />}>
              <Route index element={<Overview />} />
              <Route path="customers" element={<Customers />} />
              <Route path="health" element={<ServiceHealth />} />
              <Route path="audit" element={<AuditLog />} />
              <Route path="support" element={<SupportRequests />} />
            </Route>
          </Route>
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </AuthProvider>
  );
}

// Layout route that simply renders its child routes (the provider wraps them).
function RoutesWithWorkspaces() { return <Outlet />; }
