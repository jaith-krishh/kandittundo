import { useState } from 'react';
import { getAllMovies, errorMessage } from '../api';
import { useMovieList } from '../context/MovieContext';
import { GENRES } from '../lib/constants';
import { toCSV } from '../lib/csv';
import MovieGrid from '../components/MovieGrid';
import ToggleGroup, { MEDIA_TYPES } from '../components/ToggleGroup';

const NO_FILTERS = { genre: [], minRating: '', maxRating: '', rewatch: '' };

function download(text, filename) {
  // The invisible mark at the start makes Excel read Malayalam, Hindi etc. correctly
  const url = URL.createObjectURL(new Blob(['\uFEFF', text], { type: 'text/csv;charset=utf-8' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: filename });
  link.click();
  URL.revokeObjectURL(url);
}

export default function WatchedPage() {
  const [q, setQ] = useState('');
  const [mediaType, setMediaType] = useState('all');
  const [sortBy, setSortBy] = useState('date_watched');
  const [sortOrder, setSortOrder] = useState('desc');
  const [filters, setFilters] = useState(NO_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Only send what is set
  const params = Object.fromEntries(Object.entries({
    status: 'watched', sortBy, sortOrder, q: q.trim(), mediaType: mediaType === 'all' ? '' : mediaType, ...filters
  }).filter(([, v]) => v.length));
  const { total } = useMovieList(params);

  const hasFilters = Object.values(filters).some(v => v.length);
  const isNarrowed = hasFilters || params.q || params.mediaType;
  const setFilter = (name, value) => setFilters(prev => ({ ...prev, [name]: value }));
  const toggleGenre = (g) =>
    setFilter('genre', filters.genre.includes(g) ? filters.genre.filter(x => x !== g) : [...filters.genre, g]);

  // Exports everything that matches, not just the titles loaded so far
  const exportCSV = async () => {
    setExporting(true);
    try {
      download(toCSV(await getAllMovies(params)), 'kandittundo_watched.csv');
    } catch (err) {
      alert(errorMessage(err, 'Could not export your list. Please try again.'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
        <h1 className="page-title">Watched <span className="muted" style={{ fontSize: 16 }}>({total})</span></h1>
        <ToggleGroup label="Type" options={MEDIA_TYPES} value={mediaType} onChange={setMediaType} />
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Search watched..."
            aria-label="Search watched" className="input input-sm" style={{ width: 180 }} />
          <select value={sortBy} onChange={e => setSortBy(e.target.value)} aria-label="Sort by" className="input input-sm input-auto">
            <option value="date_watched">Date Watched</option>
            <option value="rating">Rating</option>
          </select>
          <select value={sortOrder} onChange={e => setSortOrder(e.target.value)} aria-label="Sort direction" className="input input-sm input-auto">
            <option value="desc">↓ Desc</option>
            <option value="asc">↑ Asc</option>
          </select>
          <button onClick={exportCSV} disabled={exporting || !total} className="btn btn-ghost btn-sm" title="Export to CSV">
            {exporting ? 'Exporting...' : '↓ Export'}
          </button>
          <button onClick={() => setShowFilters(!showFilters)} aria-expanded={showFilters} className="btn btn-ghost btn-sm">
            Filters {hasFilters ? '●' : ''}
          </button>
        </div>
      </div>

      {showFilters && (
        <div className="panel" style={{ padding: 16, marginBottom: 20 }}>
          <div className="muted" style={{ fontSize: 13, marginBottom: 8 }}>Genres</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
            {GENRES.map(g => (
              <button key={g} onClick={() => toggleGenre(g)} aria-pressed={filters.genre.includes(g)}
                className={`btn btn-ghost btn-sm ${filters.genre.includes(g) ? 'is-picked' : ''}`}>{g}</button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <label className="field" style={{ width: 90 }}>
              Min Rating
              <input type="number" min="0" max="10" className="input" value={filters.minRating} onChange={e => setFilter('minRating', e.target.value)} />
            </label>
            <label className="field" style={{ width: 90 }}>
              Max Rating
              <input type="number" min="0" max="10" className="input" value={filters.maxRating} onChange={e => setFilter('maxRating', e.target.value)} />
            </label>
            <label className="field" style={{ width: 110 }}>
              Rewatch
              <select className="input" value={filters.rewatch} onChange={e => setFilter('rewatch', e.target.value)}>
                <option value="">All</option>
                <option>Yes</option><option>Maybe</option><option>No</option>
              </select>
            </label>
            <button onClick={() => setFilters(NO_FILTERS)} className="btn btn-ghost btn-sm">Clear</button>
          </div>
        </div>
      )}

      <MovieGrid empty={isNarrowed ? 'Nothing matches these filters.' : 'No watched movies yet. Mark movies from your watchlist as watched.'} />
    </div>
  );
}
