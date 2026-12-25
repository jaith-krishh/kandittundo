import Poster from './Poster';

const REWATCH_COLOR = { Yes: 'var(--green)', Maybe: 'var(--gold)', No: 'var(--accent2)' };

export default function MovieCard({ movie, onClick, actions }) {
  return (
    <div className="card" style={{ cursor: 'pointer' }} onClick={onClick}>
      <div style={{ position: 'relative' }}>
        <Poster movie={movie} width="100%" radius={0} style={{ aspectRatio: '2/3', fontSize: movie.poster_url ? undefined : 40 }} />
        {movie.rank && <span className="card-tag" style={{ left: 8, background: 'var(--accent)', color: '#fff' }}>#{movie.rank}</span>}
        {movie.rating != null && <span className="card-tag" style={{ right: 8, background: 'rgba(0,0,0,0.8)', color: 'var(--gold)' }}>{movie.rating}</span>}
      </div>
      <div style={{ padding: '10px 12px' }}>
        <div className="ellipsis" style={{ fontWeight: 600, fontSize: 13, marginBottom: 4 }}>{movie.title}</div>
        <div className="muted" style={{ fontSize: 11, marginBottom: 6 }}>{movie.release_year}</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 8 }}>
          {movie.genres.slice(0, 2).map(g => <span key={g} className="badge">{g}</span>)}
        </div>
        {movie.rewatch_value && (
          <div style={{ fontSize: 11, color: REWATCH_COLOR[movie.rewatch_value] }}>Rewatch: {movie.rewatch_value}</div>
        )}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8, alignItems: 'center' }} onClick={e => e.stopPropagation()}>
          {movie.media_type === 'tv' && <span className="tag-tv">TV</span>}
          {actions}
        </div>
      </div>
    </div>
  );
}
