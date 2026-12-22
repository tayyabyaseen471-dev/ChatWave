export default function Loading({ label = 'Loading…' }) {
  return (
    <div className="center-screen" role="status" aria-live="polite">
      <div><span className="spinner" /> <span style={{ marginLeft: 8 }}>{label}</span></div>
    </div>
  );
}
