import { useState, useEffect } from 'react';
import { useMovies } from '../context/MovieContext';
import { useRatingForm } from '../lib/useRatingForm';
import { getDetails, errorMessage } from '../api';
import Poster from './Poster';
import RatingFields from './RatingFields';
import SeasonRatings from './SeasonRatings';

export default function SearchPreviewModal({ movie, onClose, onAdded }) {
  const { findSaved, addEntry, addToWatchlist, markWatched } = useMovies();
  const existing = findSaved(movie);
  // Start from the season progress already saved for a show on the watchlist
  const [subject] = useState(() => ({ ...movie, season_ratings: existing?.season_ratings }));
  const form = useRatingForm(subject, { allSeasonsWatched: true });
  const { setTotalSeasons } = form;
  const [rating, setRating] = useState(false); // the "Mark as Watched" form is open
  const [seasonsPending, setSeasonsPending] = useState(movie.media_type === 'tv');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const isTV = movie.media_type === 'tv';
  const alreadyWatched = existing?.status === 'watched';
  const alreadyWatchlist = existing?.status === 'watchlist';

  // The number of seasons is only needed (and fetched) once the form opens
  useEffect(() => {
    if (!rating || !isTV) return;
    getDetails(movie.movie_id, 'tv')
      .then(d => { if (d.total_seasons) setTotalSeasons(d.total_seasons); })
      .catch(() => {}) // the show can still be rated as a whole
      .finally(() => setSeasonsPending(false));
  }, [rating, isTV, movie.movie_id, setTotalSeasons]);

  const save = async (action) => {
    setError('');
    setSaving(true);
    try {
      await action();
      onAdded();
      onClose();
    } catch (e) {
      setError(errorMessage(e));
      setSaving(false);
    }
  };

  const handleWatched = () => {
    if (form.error) return setError(form.error);
    // Already on the watchlist → move that entry to watched instead of adding a duplicate
    save(() => existing
      ? markWatched(existing._id, form.payload())
      : addEntry({ ...movie, ...form.payload(), status: 'watched' }));
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" role="dialog" aria-label={movie.title} style={{ maxWidth: 500 }} onClick={e => e.stopPropagation()}>
        <div className="modal-body">
          <Poster movie={movie} width={120} height={180} radius={8} placeholder="No poster" />

          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 4, paddingRight: 24, flexWrap: 'wrap' }}>
              <h2 style={{ fontSize: 18, fontWeight: 700 }}>{movie.title}</h2>
              {existing && (
                <span className={`pill pill-${existing.status}`}>{alreadyWatched ? 'Watched' : 'On Watchlist'}</span>
              )}
            </div>

            <div className="muted" style={{ fontSize: 13, marginBottom: 8 }}>
              {movie.release_year}
              {movie.original_language && movie.original_language !== 'en' && (
                <span className="badge" style={{ marginLeft: 8 }}>{movie.original_language.toUpperCase()}</span>
              )}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 12 }}>
              {movie.genres?.slice(0, 3).map(g => <span key={g} className="badge">{g}</span>)}
            </div>

            {movie.tmdb_rating && (
              <div style={{ fontSize: 13, color: 'var(--gold)', marginBottom: 8, fontWeight: 600 }}>TMDB {movie.tmdb_rating} / 10</div>
            )}
            {movie.overview && <p className="overview" style={{ marginBottom: 12 }}>{movie.overview}</p>}
            {error && <div className="error-text" role="alert" style={{ marginBottom: 8 }}>{error}</div>}

            {!rating ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {!alreadyWatched && (
                  <button onClick={() => save(() => addToWatchlist(movie))} disabled={saving || alreadyWatchlist}
                    className="btn btn-ghost btn-wide">
                    {alreadyWatchlist ? 'Already on Watchlist' : '+ Add to Watchlist'}
                  </button>
                )}
                <button onClick={() => setRating(true)} disabled={saving || alreadyWatched} className="btn btn-primary btn-wide">
                  {alreadyWatched ? 'Watched' : 'Mark as Watched'}
                </button>
              </div>
            ) : (
              <div className="form-stack">
                {seasonsPending && <div className="muted" style={{ fontSize: 12 }}>Loading seasons...</div>}
                {isTV && form.seasons.length > 0 && <SeasonRatings form={form} title="Season Ratings" />}
                <RatingFields form={form} hasSeasons={isTV} />
                <div style={{ display: 'flex', gap: 8 }}>
                  <button onClick={handleWatched} disabled={saving} className="btn btn-primary">{saving ? 'Saving...' : 'Save'}</button>
                  <button onClick={() => setRating(false)} className="btn btn-ghost">Back</button>
                </div>
              </div>
            )}
          </div>
        </div>

        <button onClick={onClose} className="modal-close" aria-label="Close">×</button>
      </div>
    </div>
  );
}
