import Avatar from './Avatar';
import Poster from './Poster';

const Stat = ({ children }) => (
  <div style={{ background: 'var(--bg3)', padding: '6px 12px', borderRadius: 20, fontSize: 13, fontWeight: 600 }}>{children}</div>
);

// A public (or private) profile, shown both at /u/username and in the "Search User" window
export default function ProfileView({ data }) {
  const { profile, stats, topMovies, isPrivate } = data;
  return (
    <>
      <div className="glass-panel" style={{ padding: 32, display: 'flex', alignItems: 'center', gap: 24, flexWrap: 'wrap' }}>
        <Avatar user={profile} size={100} background="var(--bg3)" color="var(--text2)" />
        <div>
          {/* Private profiles only come back with a username */}
          <h1 style={{ fontSize: 32, fontWeight: 700, marginBottom: 4 }}>{profile.displayName || profile.username}</h1>
          <div className="muted" style={{ fontSize: 16 }}>@{profile.username}</div>
          {!isPrivate && (
            <div style={{ marginTop: 12, display: 'flex', gap: 16, flexWrap: 'wrap' }}>
              <Stat><span style={{ color: 'var(--accent)' }}>{stats?.totalWatched || 0}</span> Watched</Stat>
              {stats?.topGenre && <Stat>Top Genre: <span style={{ color: 'var(--gold)' }}>{stats.topGenre}</span></Stat>}
            </div>
          )}
        </div>
      </div>

      {isPrivate ? (
        <div className="empty-state" style={{ marginTop: 48 }}>
          <h2 style={{ fontSize: 20, fontWeight: 600, color: 'var(--text)', marginBottom: 8 }}>This account is private</h2>
          <p>Only the owner can see their movie list and stats.</p>
        </div>
      ) : topMovies?.length > 0 && (
        <div style={{ marginTop: 48 }}>
          <h2 style={{ fontSize: 22, fontWeight: 700, borderBottom: '1px solid var(--border)', paddingBottom: 12 }}>Top 10 Rated</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 16, marginTop: 16 }}>
            {topMovies.map((m, i) => (
              <div key={`${m.media_type}-${m.movie_id}`} style={{ position: 'relative' }}>
                <div className="rank-medal">{i + 1}</div>
                <Poster movie={m} width="100%" radius={8} placeholder={m.title} style={{ aspectRatio: '2/3' }} />
                <div className="ellipsis" style={{ marginTop: 8, fontSize: 14, fontWeight: 600 }}>{m.title}</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4, fontSize: 12 }}>
                  <span className="muted">{m.release_year}</span>
                  <span style={{ color: 'var(--gold)', fontWeight: 600 }}>{m.rating}/10</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
