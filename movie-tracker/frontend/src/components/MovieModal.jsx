import { useState, useEffect } from 'react';
import { useMovies } from '../context/MovieContext';
import { useRatingForm } from '../lib/useRatingForm';
import { countryName } from '../lib/constants';
import { formatDate } from '../lib/dates';
import { useDetails } from '../lib/useDetails';
import { getTrailer, getProviders, errorMessage } from '../api';
import Credits from './Credits';
import Poster from './Poster';
import RatingFields, { DateField } from './RatingFields';
import Score from './Score';
import SeasonRatings from './SeasonRatings';

const STATUS_LABEL = { dropped: 'Dropped', completed: 'Completed', ongoing: 'Ongoing' };

export default function MovieModal({ movie, initialView = 'info', onClose }) {
  const { markWatched, editMovie, removeMovie } = useMovies();
  const form = useRatingForm(movie);
  const { setTotalSeasons } = form;
  const [view, setView] = useState(initialView); // 'info' | 'rate'
  const [transitioning, setTransitioning] = useState(false);
  const [trailer, setTrailer] = useState(null);
  const { details, loaded } = useDetails(movie);
  const [watch, setWatch] = useState(null); // { country, providers }
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);

  const isTV = movie.media_type === 'tv';
  const isWatched = movie.status === 'watched';
  const isMultiSeason = isTV && form.seasons.length > 1;
  const overview = details.overview || movie.overview;
  // Until the season count is known, a show can't tell which form it needs
  const seasonsPending = isTV && !loaded && !form.seasons.length;

  useEffect(() => {
    const type = movie.media_type || 'movie';
    // These are extras: without them the modal still works, so failures are ignored
    getTrailer(movie.movie_id, type).then(d => setTrailer(d.key)).catch(() => {});
    getProviders(movie.movie_id, type).then(setWatch).catch(() => {});
  }, [movie.movie_id, movie.media_type]);

  useEffect(() => {
    if (isTV && details.total_seasons) setTotalSeasons(details.total_seasons);
  }, [isTV, details.total_seasons, setTotalSeasons]);

  const switchTo = (next) => {
    setSaveError('');
    setTransitioning(true);
    setTimeout(() => { setView(next); setTransitioning(false); }, 200);
  };

  // Runs a save, validating first and showing any server error instead of failing silently
  const save = async (action) => {
    if (form.error) return setSaveError(form.error);
    setSaveError('');
    setSaving(true);
    try {
      await action();
      onClose();
    } catch (err) {
      setSaveError(errorMessage(err, 'Could not save. Please try again.'));
      setSaving(false);
    }
  };

  const handleSave = () => save(() => isWatched
    ? editMovie(movie._id, form.payload())
    : markWatched(movie._id, form.payload()));

  // Shows on the watchlist: keep the progress without moving to Watched
  const handleSaveProgress = () =>
    save(() => editMovie(movie._id, { ...form.seasonPayload(), watch_status: 'ongoing' }));
  const handleFinish = (watch_status) =>
    save(() => markWatched(movie._id, { ...form.payload(), watch_status }));
  const handleDropped = () => {
    if (confirm('Mark as dropped? This will move it to your Watched list.')) handleFinish('dropped');
  };

  const handleDelete = async () => {
    if (!confirm('Remove this?')) return;
    try {
      await removeMovie(movie._id);
      onClose();
    } catch (err) {
      alert(errorMessage(err, 'Could not remove. Please try again.'));
    }
  };

  const errorLine = saveError && <div className="error-text" role="alert">{saveError}</div>;

  const actions = (primary) => (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
      {primary}
      {trailer && (
        <a href={`https://www.youtube.com/watch?v=${encodeURIComponent(trailer)}`} target="_blank" rel="noreferrer"
          className="btn btn-ghost btn-sm">Trailer</a>
      )}
      <button onClick={handleDelete} className="btn btn-ghost btn-sm" style={{ color: 'var(--accent)' }}>Remove</button>
    </div>
  );

  const info = (
    <>
      {overview && <p className="overview" style={{ marginBottom: 14 }}>{overview}</p>}
      {!isWatched ? actions(
        <button onClick={() => switchTo('rate')} className="btn btn-primary">
          {isMultiSeason ? 'Track Seasons' : 'Watched'}
        </button>
      ) : (
        <>
          {movie.rating != null && (
            <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--gold)', marginBottom: 6 }}>{movie.rating} / 10</div>
          )}
          {isTV && movie.season_ratings?.length > 0 && (
            <div style={{ marginBottom: 10 }}>
              <div className="section-label">Seasons</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {movie.season_ratings.map(s => (
                  <div key={s.season} style={{ background: 'var(--bg3)', borderRadius: 6, padding: '4px 10px', fontSize: 12 }}>
                    <span className="muted">S{s.season} </span>
                    {s.rating != null
                      ? <span style={{ color: 'var(--gold)', fontWeight: 600 }}>{s.rating}</span>
                      : <span style={{ color: 'var(--green)' }} title="Watched, not rated">✓</span>}
                    {s.remarks && <span className="muted" style={{ marginLeft: 4 }}>· {s.remarks}</span>}
                  </div>
                ))}
              </div>
            </div>
          )}
          {movie.remarks && <p className="muted" style={{ fontSize: 13, marginBottom: 8 }}>{movie.remarks}</p>}
          {movie.rewatch_value && (
            <div style={{ fontSize: 13, marginBottom: 8 }}>Rewatch: <strong>{movie.rewatch_value}</strong></div>
          )}
          {movie.date_watched && (
            <div className="muted" style={{ fontSize: 12, marginBottom: 12 }}>Watched: {formatDate(movie.date_watched)}</div>
          )}
          {actions(<button onClick={() => switchTo('rate')} className="btn btn-ghost btn-sm">Edit</button>)}
        </>
      )}
    </>
  );

  // A show still on the watchlist: tick off seasons, and finish or drop it when done
  const seasonTracker = (
    <div className="form-stack">
      <SeasonRatings form={form} title="Season Progress" />
      <div className="muted" style={{ fontSize: 11 }}>Overall rating auto-calculated from rated seasons.</div>
      <DateField form={form} label="Finished On" />
      {errorLine}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button onClick={handleSaveProgress} disabled={saving} className="btn btn-ghost btn-sm">Save Progress</button>
        <button onClick={() => handleFinish('completed')} disabled={saving} className="btn btn-primary btn-sm">Completed</button>
        <button onClick={handleDropped} disabled={saving} className="btn btn-ghost btn-sm"
          style={{ color: 'var(--accent)', borderColor: 'var(--accent)', marginLeft: 'auto' }}>
          End Watch
        </button>
      </div>
      <button onClick={() => switchTo('info')} className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }}>Back</button>
    </div>
  );

  const ratingForm = (
    <div className="form-stack">
      {isMultiSeason && <SeasonRatings form={form} title="Edit Season Ratings" />}
      <RatingFields form={form} hasSeasons={isMultiSeason} />
      {errorLine}
      <div style={{ display: 'flex', gap: 8 }}>
        <button onClick={handleSave} disabled={saving} className="btn btn-primary">{saving ? 'Saving...' : 'Save'}</button>
        <button onClick={() => switchTo('info')} className="btn btn-ghost">Back</button>
      </div>
    </div>
  );

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" role="dialog" aria-label={movie.title} onClick={e => e.stopPropagation()}>
        <div className="modal-body">
          <Poster movie={movie} width={140} height={210} radius={8} placeholder="No poster" />

          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 4, paddingRight: 24, flexWrap: 'wrap' }}>
              <h2 style={{ fontSize: 20, fontWeight: 700 }}>{movie.title}</h2>
              {STATUS_LABEL[movie.watch_status] && (
                <span className={`pill pill-${movie.watch_status}`}>{STATUS_LABEL[movie.watch_status]}</span>
              )}
            </div>

            <div className="muted" style={{ fontSize: 13, marginBottom: 8 }}>{movie.release_year}</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
              {movie.genres.map(g => <span key={g} className="badge">{g}</span>)}
            </div>
            <Score rating={details.tmdb_rating || movie.tmdb_rating} style={{ display: 'block', marginBottom: 8 }} />
            <Credits movie={movie} details={details} />

            {watch?.providers.length > 0 && (
              <div style={{ marginBottom: 12 }}>
                <div className="section-label">
                  Where to watch in {countryName(watch.country)}
                  <span style={{ textTransform: 'none', fontWeight: 400 }}> · data by JustWatch</span>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {watch.providers.slice(0, 5).map(p => p.logo_path
                    ? <img key={p.provider_id} src={p.logo_path} alt={p.provider_name} title={p.provider_name}
                        style={{ width: 28, height: 28, borderRadius: 6, objectFit: 'cover' }} />
                    : <span key={p.provider_id} className="badge">{p.provider_name}</span>
                  )}
                </div>
              </div>
            )}

            <div style={{ transition: 'opacity 0.2s ease', opacity: transitioning ? 0 : 1 }}>
              {view === 'info' ? info
                : seasonsPending ? <div className="muted" style={{ fontSize: 13 }}>Loading seasons...</div>
                : isMultiSeason && !isWatched ? seasonTracker : ratingForm}
            </div>
          </div>
        </div>

        <button onClick={onClose} className="modal-close" aria-label="Close">×</button>
      </div>
    </div>
  );
}
