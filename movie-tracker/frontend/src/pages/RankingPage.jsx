import { useCallback, useEffect, useRef, useState } from 'react';
import { getRanking, saveRanking, errorMessage } from '../api';
import { utcOffset } from '../lib/dates';
import { orderByRating, placeAt, rankedOf, removeRank, unrankedOf } from '../lib/ranking';
import { forgetData } from '../lib/useData';
import Poster from '../components/Poster';
import ToggleGroup from '../components/ToggleGroup';

const SHOWN_AT_ONCE = 100;
const SAVE_DELAY = 600;
const NO_DATE = 0; // the "year" of titles without a watched date

// Saves the order shortly after the last change, and straight away when leaving the page
function useSaveOrder(onError) {
  const timer = useRef(null);
  const pending = useRef(null);

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    const change = pending.current;
    pending.current = null;
    if (!change) return;
    try {
      await saveRanking(change.year, change.ids, utcOffset());
      // The Year in Review follows this order
      forgetData(`year:${change.year}`);
      forgetData(`year-people:${change.year}`);
    } catch (err) {
      onError(errorMessage(err, 'Could not save your order. Please try again.'));
    }
  }, [onError]);

  useEffect(() => () => { flush(); }, [flush]);

  return (year, movies) => {
    if (pending.current && pending.current.year !== year) flush();
    pending.current = { year, ids: rankedOf(movies).map(m => m._id) };
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, SAVE_DELAY);
  };
}

function Row({ movie, lead, children, ...props }) {
  return (
    <div className="list-row" {...props}>
      {lead}
      <Poster movie={movie} width={36} height={54} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 600 }}>{movie.title}</div>
        <div className="muted" style={{ fontSize: 12 }}>{movie.release_year}</div>
      </div>
      {movie.rating != null && <span style={{ color: 'var(--gold)', fontWeight: 600 }}>{movie.rating}</span>}
      {children}
    </div>
  );
}

// Type a number to move a title there. Keyed by rank, so it resets whenever the order changes.
function PositionInput({ movie, onPlace }) {
  const commit = (e) => {
    const value = Number(e.target.value);
    if (e.target.value !== '' && value !== movie.rank) onPlace(value);
    else e.target.value = movie.rank ?? '';
  };
  return (
    <input key={movie.rank} type="number" min="1" defaultValue={movie.rank ?? ''} placeholder="#"
      className="input input-sm rank-input"
      aria-label={`Position of ${movie.title}`}
      onBlur={commit} onKeyDown={e => { if (e.key === 'Enter') e.target.blur(); }} />
  );
}

function MyOrder({ movies, onChange, limit }) {
  const [dragged, setDragged] = useState(null);
  const [over, setOver] = useState(null);
  const ranked = rankedOf(movies);
  const unranked = unrankedOf(movies);
  const place = (movie, position) => onChange(placeAt(movies, movie._id, position));

  return (
    <>
      {ranked.length === 0 && (
        <div className="empty-state" style={{ padding: '24px 0' }}>
          <p style={{ marginBottom: 12 }}>Put your favourites of the year in your own order, whatever you rated them.</p>
          {movies.some(m => m.rating != null) && (
            <button onClick={() => onChange(orderByRating(movies))} className="btn btn-primary btn-sm">Start from my ratings</button>
          )}
        </div>
      )}
      <div className="list-stack">
        {ranked.slice(0, limit).map(m => (
          <Row key={m._id} movie={m} draggable
            style={{ cursor: 'grab', opacity: dragged === m._id ? 0.4 : 1, borderColor: over === m._id ? 'var(--accent)' : undefined }}
            onDragStart={e => { setDragged(m._id); e.dataTransfer.effectAllowed = 'move'; }}
            onDragOver={e => { if (dragged) { e.preventDefault(); setOver(m._id); } }}
            onDrop={e => { e.preventDefault(); if (dragged && dragged !== m._id) onChange(placeAt(movies, dragged, m.rank)); }}
            onDragEnd={() => { setDragged(null); setOver(null); }}
            lead={<PositionInput movie={m} onPlace={position => place(m, position)} />}>
            <div style={{ display: 'flex', gap: 4 }}>
              <button className="btn btn-ghost btn-sm" aria-label={`Move ${m.title} up`} disabled={m.rank === 1} onClick={() => place(m, m.rank - 1)}>↑</button>
              <button className="btn btn-ghost btn-sm" aria-label={`Move ${m.title} down`} disabled={m.rank === ranked.length} onClick={() => place(m, m.rank + 1)}>↓</button>
              <button className="btn btn-ghost btn-sm rank-remove" aria-label={`Take ${m.title} out of the ranking`} onClick={() => onChange(removeRank(movies, m._id))}>×</button>
            </div>
          </Row>
        ))}
      </div>
      {ranked.length > 0 && unranked.length > 0 && (
        <>
          <div className="section-label" style={{ margin: '28px 0 10px' }}>Not in your order yet ({unranked.length})</div>
          <div className="list-stack">
            {unranked.slice(0, limit).map(m => (
              <Row key={m._id} movie={m} lead={<PositionInput movie={m} onPlace={position => place(m, position)} />}>
                <button className="btn btn-ghost btn-sm" onClick={() => place(m, ranked.length + 1)}>Add</button>
              </Row>
            ))}
          </div>
        </>
      )}
    </>
  );
}

export default function RankingPage() {
  const thisYear = new Date().getFullYear();
  const [all, setAll] = useState(null);
  const [year, setYear] = useState(thisYear);
  const [error, setError] = useState('');
  const [chosenView, setView] = useState(null);
  const [limit, setLimit] = useState(SHOWN_AT_ONCE);
  const saveOrder = useSaveOrder(setError);

  useEffect(() => {
    getRanking(utcOffset()).then(setAll)
      .catch(err => setError(errorMessage(err, 'Could not load your ranking. Please try again.')));
  }, []);

  const errorLine = error && <div className="error-text" role="alert" style={{ marginBottom: 16 }}>{error}</div>;
  if (!all) return errorLine || <p className="muted">Loading...</p>;
  if (all.length === 0) return <div className="empty-state"><p>No watched movies to rank yet.</p></div>;

  const movies = all.filter(m => m.year === year);
  // This year is always there, so a new one starts empty; titles without a date are at the far end
  const years = [...new Set([...all.map(m => m.year), thisYear])].sort((a, b) => a - b);
  const position = years.indexOf(year);
  const yearName = (y) => y === NO_DATE ? 'No date' : y;
  const view = chosenView || (movies.some(m => m.rank != null) ? 'mine' : 'rating');

  const goTo = (next) => { setYear(next); setView(null); setLimit(SHOWN_AT_ONCE); };
  const arrow = (step, symbol) => {
    const next = years[position + step];
    return (
      <button type="button" className="btn btn-ghost btn-sm" disabled={next === undefined} onClick={() => goTo(next)}
        aria-label={next === undefined ? 'No more years' : `Go to ${yearName(next)}`}>{symbol}</button>
    );
  };
  const handleChange = (next) => {
    setError('');
    const changed = new Map(next.map(m => [m._id, m]));
    setAll(all.map(m => changed.get(m._id) || m));
    saveOrder(year, next);
  };

  const rated = movies.filter(m => m.rating != null); // the server already sorts by rating
  const unrated = movies.filter(m => m.rating == null);
  const shown = view === 'unrated' ? unrated : rated;
  const longest = view === 'mine' ? Math.max(rankedOf(movies).length, unrankedOf(movies).length) : shown.length;

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 24, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <h1 className="page-title" style={{ marginRight: 8 }}>Ranking</h1>
          {arrow(-1, '‹')}
          <strong style={{ fontSize: 16, minWidth: 44, textAlign: 'center' }}>{yearName(year)}</strong>
          {arrow(1, '›')}
        </div>
        <ToggleGroup label="Order" value={view} onChange={v => { setView(v); setLimit(SHOWN_AT_ONCE); }}
          options={[['rating', 'By rating'], ['mine', 'My order'], ...(unrated.length ? [['unrated', `Unrated (${unrated.length})`]] : [])]} />
      </div>
      {errorLine}

      {movies.length === 0 ? (
        <div className="empty-state"><p>Nothing watched in {year} yet, so your ranking starts fresh. Use ‹ to see earlier years.</p></div>
      ) : view === 'mine' ? <MyOrder movies={movies} onChange={handleChange} limit={limit} /> : (
        <div className="list-stack">
          {shown.slice(0, limit).map((m, i) => (
            <Row key={m._id} movie={m} lead={
              <span style={{ color: view === 'unrated' ? 'var(--text2)' : 'var(--accent)', fontWeight: 700, fontSize: 18, minWidth: 28 }}>
                {view === 'unrated' ? '—' : `#${i + 1}`}
              </span>
            } />
          ))}
          {shown.length === 0 && <div className="empty-state">No rated movies yet.</div>}
        </div>
      )}

      {longest > limit && (
        <div style={{ textAlign: 'center', paddingTop: 24 }}>
          <button onClick={() => setLimit(l => l + SHOWN_AT_ONCE)} className="btn btn-ghost btn-sm">Show more</button>
        </div>
      )}
    </div>
  );
}
