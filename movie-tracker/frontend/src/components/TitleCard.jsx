import { useMovies } from '../context/MovieContext';
import Poster from './Poster';

// A film or show that may not be in the user's lists yet
// onHide adds a "Not interested" button to titles that aren't saved
export default function TitleCard({ movie, onClick, tag, note, onHide }) {
  const status = useMovies().findSaved(movie)?.status;
  const card = (
    <button type="button" className="title-card" onClick={onClick}>
      <span className="title-card-poster">
        <Poster movie={movie} width="100%" radius={8} style={{ aspectRatio: '2/3' }} />
        {tag && <span className="card-tag" style={{ left: 8, background: 'var(--accent)', color: '#fff' }}>{tag}</span>}
        {movie.imdb_rating && <span className="card-tag card-score" title="IMDb rating">★ {movie.imdb_rating}</span>}
        {/* "Watched" next to "Season 3" would suggest that season was watched */}
        {status && !tag && <span className={`pill pill-${status} title-card-status`}>{status === 'watched' ? 'Watched' : 'On Watchlist'}</span>}
      </span>
      <span className="ellipsis title-card-name">{movie.title}</span>
      <span className="ellipsis muted title-card-note">
        {[movie.release_year !== 'N/A' && movie.release_year, movie.media_type === 'tv' && 'TV', note].filter(Boolean).join(' · ')}
      </span>
    </button>
  );
  if (!onHide || status) return card;
  return (
    <div className="title-card-wrap">
      {card}
      <button type="button" className="title-card-hide" onClick={onHide}
        title="Not interested" aria-label={`Not interested in ${movie.title}`}>×</button>
    </div>
  );
}
