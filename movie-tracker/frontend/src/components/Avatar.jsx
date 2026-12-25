import { avatarUrl } from '../api';

// The user's picture, or their initial
export default function Avatar({ user, size, background = 'var(--accent)', color = '#fff' }) {
  const box = { width: size, height: size, borderRadius: '50%', flexShrink: 0 };
  if (user.avatar) return <img src={avatarUrl(user.avatar)} alt="" style={{ ...box, objectFit: 'cover' }} />;
  return (
    <div style={{ ...box, background, color, display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: Math.round(size * 0.4), fontWeight: 700 }}>
      {(user.displayName || user.username)?.[0]?.toUpperCase() || '?'}
    </div>
  );
}
