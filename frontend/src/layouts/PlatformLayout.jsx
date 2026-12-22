import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext.jsx';
import Logo from '../components/Logo.jsx';

// Screen 07 shell — platform operations (FR-55..57). Separate from workspace roles.
export default function PlatformLayout() {
  const { signOut } = useAuth();
  const item = ({ isActive }) => (isActive ? 'active' : '');
  return (
    <div className="pshell">
      <aside className="pside">
        <Logo />
        <span className="label">PLATFORM</span>
        <nav className="pnav" aria-label="Platform">
          <NavLink to="/platform" end className={item}>Overview</NavLink>
          <NavLink to="/platform/customers" className={item}>Customers</NavLink>
          <NavLink to="/platform/health" className={item}>Service health</NavLink>
          <NavLink to="/platform/audit" className={item}>Audit log</NavLink>
          <NavLink to="/platform/support" className={item}>Support requests</NavLink>
        </nav>
        <div className="bottom">
          <Link to="/">Back to workspaces</Link>
          <button onClick={signOut}>Sign out</button>
        </div>
      </aside>
      <main className="pmain"><Outlet /></main>
    </div>
  );
}
