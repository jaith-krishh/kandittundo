import { useAuth } from '../context/AuthContext';
import { usePublicProfile } from '../lib/usePublicProfile';
import ProfileView from '../components/ProfileView';

const centered = { minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' };

export default function PublicProfilePage({ username }) {
  const { user } = useAuth();
  const { data, error } = usePublicProfile(username);

  if (error) return (
    <div style={centered}>
      <h2 style={{ marginBottom: 16 }}>Oops!</h2>
      <p className="muted">{error}</p>
      <a href="/" className="btn btn-primary" style={{ marginTop: 24 }}>Go Home</a>
    </div>
  );
  if (!data) return <div style={centered}><span className="spinner" aria-label="Loading" /></div>;

  return (
    <div style={{ maxWidth: 900, margin: '0 auto', padding: '40px 20px', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <a href="/" style={{ textDecoration: 'none', color: 'white', fontSize: 24, fontWeight: 800, letterSpacing: '-0.03em', marginBottom: 40 }}>
        kandittundo<span style={{ color: 'var(--accent)' }}>?</span>
      </a>

      <ProfileView data={data} />

      {!user && (
        <div style={{ marginTop: 'auto', paddingTop: 60, paddingBottom: 20, textAlign: 'center' }}>
          <div className="glass-panel" style={{ padding: '32px 20px', background: 'rgba(229, 9, 20, 0.05)', borderColor: 'rgba(229, 9, 20, 0.2)' }}>
            <h3 style={{ marginBottom: 12, fontSize: 20 }}>Create your own movie list</h3>
            <p className="muted" style={{ marginBottom: 20, fontSize: 14 }}>Track, rate, and rank everything you watch.</p>
            <a href="/" className="btn btn-primary">Get Started Free</a>
          </div>
        </div>
      )}
    </div>
  );
}
