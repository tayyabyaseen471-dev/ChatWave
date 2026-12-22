import { avatarColors, initials } from '../lib/format.js';

export default function Avatar({ name, id, size = 34 }) {
  const [bg, fg] = avatarColors(id || name || '');
  return (
    <span className="avatar" style={{ width: size, height: size, background: bg, color: fg, fontSize: Math.max(10, Math.round(size * 0.32)) }} aria-hidden="true">
      {initials(name)}
    </span>
  );
}
