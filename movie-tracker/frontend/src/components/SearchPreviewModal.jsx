import { useState, useEffect } from 'react';
import { useMovies } from '../context/MovieContext';
import { useRatingForm } from '../lib/useRatingForm';
import { useDetails } from '../lib/useDetails';
import { useEscape } from '../lib/useEscape';
import { useExtras } from '../lib/useExtras';
import { errorMessage } from '../api';
import AddToList from './AddToList';
import Credits from './Credits';
import { TrailerLink, WhereToWatch } from './Extras';
import Poster from './Poster';
import RatingFields from './RatingFields';
import Score from './Score';
import SeasonRatings from './SeasonRatings';

export default function SearchPreviewModal({ movie, onClose, onAdded }) {
  const { findSaved, addEntry, addToWatchlist, markWatched } = useMovies();
  const existing = findSaved(movie);
  // Start from the season progress already saved for a show on the watchlist
  const [subject] = useState(() => ({ ...movie, season_ratings: existing?.season_ratings }));
  const form = useRatingForm(subject, { allSeasonsWatched: true });
  const { setTotalSeasons } = form;
  const [rating, setRating] = useState(false); // the "Mark as Watched" form is open
  const { details, loaded } = useDetails(movie);
  const { trailer, watch } = useExtras(movie);
  useEscape(onClose);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const isTV = movie.media_type === 'tv';
  const alreadyWatched = existing?.status === 'watched';
  const alreadyWatchlist = existing?.status === 'watchlist';

  useEffect(() => {
    if (isTV && details.total_seasons) setTotalSeasons(details.total_seasons);
  }, [isTV, details.total_seasons, setTotalSeasons]);

  const save = async (action) => {
    setError('');
    setSaving(true);
    try {
      await action();
      onAdded?.();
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

            <Score details={details} style={{ display: 'block', marginBottom: 8 }} />
            <Credits movie={movie} details={details} />
            {movie.overview && <p className="overview" style={{ marginBottom: 12 }}>{movie.overview}</p>}
            <WhereToWatch watch={watch} />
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
                <div style={{ display: 'flex', gap: 8 }}>
                  <TrailerLink trailer={trailer} />
                  <AddToList movie={movie} />
                </div>
              </div>
            ) : (
              <div className="form-stack">
                {isTV && !loaded && <div className="muted" style={{ fontSize: 12 }}>Loading seasons...</div>}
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
