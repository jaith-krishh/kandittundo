import { useMovies } from '../context/MovieContext';
import TitleFace from './TitleFace';

// A film or show that may not be in the user's lists yet
// onHide adds a "Not interested" button to titles that aren't saved; onRemove takes a title out of a list
export default function TitleCard({ movie, onClick, tag, note, onHide, onRemove }) {
  const status = useMovies().findSaved(movie)?.status;
  const card = (
    <button type="button" className="title-card" onClick={onClick}>
      <TitleFace movie={movie} note={note}>
        {tag && <span className="card-tag" style={{ left: 8, background: 'var(--accent)', color: '#fff' }}>{tag}</span>}
        {/* "Watched" next to "Season 3" would suggest that season was watched */}
        {status && !tag && <span className={`pill pill-${status} title-card-status`}>{status === 'watched' ? 'Watched' : 'On Watchlist'}</span>}
      </TitleFace>
    </button>
  );
  if (!onRemove && (!onHide || status)) return card;
  return (
    <div className="title-card-wrap">
      {card}
      <button type="button" className="title-card-hide" onClick={onRemove || onHide}
        title={onRemove ? 'Remove from list' : 'Not interested'}
        aria-label={onRemove ? `Remove ${movie.title} from this list` : `Not interested in ${movie.title}`}>×</button>
    </div>
  );
}
