export default function ConfigMissing() {
  return (
    <div className="center-screen">
      <div style={{ maxWidth: 520 }}>
        <h1 style={{ color: 'var(--ink)', marginBottom: 12 }}>ChatWave is not configured yet</h1>
        <p>
          Create <code>frontend/.env</code> from <code>frontend/.env.example</code> and fill in <code>VITE_SUPABASE_URL</code> and{' '}
          <code>VITE_SUPABASE_ANON_KEY</code>, then restart <code>npm run dev</code>. See <code>docs/SETUP_GUIDE.md</code>, step 7.
        </p>
      </div>
    </div>
  );
}
