import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="center-screen">
      <div>
        <h1 style={{ color: 'var(--ink)' }}>Page not found</h1>
        <p style={{ margin: '8px 0 20px' }}>The page you are looking for does not exist.</p>
        <Link className="btn btn-primary" to="/">Go to ChatWave</Link>
      </div>
    </div>
  );
}
