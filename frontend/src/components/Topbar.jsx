import { useOutletContext } from 'react-router-dom';
import Icon from './Icon.jsx';

export default function Topbar({ title, subtitle, children, right }) {
  const ctx = useOutletContext() ?? {};
  return (
    <header className="topbar">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
        <button className="btn-icon menu-toggle" onClick={ctx.openNav} aria-label="Open navigation"><Icon name="menu" /></button>
        <div style={{ minWidth: 0 }}>
          <h1>{title}</h1>
          {subtitle && <div className="sub">{subtitle}</div>}
        </div>
        {children}
      </div>
      <div className="tools">{right}</div>
    </header>
  );
}
