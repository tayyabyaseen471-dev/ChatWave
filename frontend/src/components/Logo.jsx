export default function Logo({ className = '' }) {
  return (
    <span className={`logo ${className}`}>
      <span className="logo-mark" aria-hidden="true">C</span>
      <span>ChatWave</span>
    </span>
  );
}
