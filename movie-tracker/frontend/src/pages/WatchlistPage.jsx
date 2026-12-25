import { useState } from 'react';
import { useMovieList } from '../context/MovieContext';
import GenrePicker from '../components/GenrePicker';
import MovieGrid from '../components/MovieGrid';
import SearchBar from '../components/SearchBar';
import ToggleGroup, { MEDIA_TYPES } from '../components/ToggleGroup';
import { languageName } from '../lib/constants';

const SORTS = [
  ['date_added:desc', 'Newest added'],
  ['date_added:asc', 'Oldest added'],
  ['tmdb_rating:desc', 'Highest rated'],
  ['release_year:desc', 'Newest release'],
  ['release_year:asc', 'Oldest release'],
  ['title:asc', 'Title A–Z']
];

export default function WatchlistPage() {
  const [ongoingOnly, setOngoingOnly] = useState(false);
  const [mediaType, setMediaType] = useState('all');
  const [sort, setSort] = useState('date_added:desc');
  const [language, setLanguage] = useState('');
  const [genres, setGenres] = useState([]);
  const [showGenres, setShowGenres] = useState(false);
  const [sortBy, sortOrder] = sort.split(':');
  const { total, index, reload } = useMovieList({
    status: 'watchlist', sortBy, sortOrder,
    ...(mediaType !== 'all' && { mediaType }),
    ...(ongoingOnly && { watchStatus: 'ongoing' }),
    ...(language && { language }),
    ...(genres.length && { genre: genres })
  });

  const watchlist = index.filter(m => m.status === 'watchlist');
  const ongoingCount = watchlist.filter(m => m.watch_status === 'ongoing'
    && (mediaType === 'all' || m.media_type === mediaType)).length;
  // Only languages that are on the list. The chosen one stays, even after its last title is gone.
  const languages = [...new Set([...watchlist.map(m => m.original_language), language])].filter(Boolean)
    .map(code => [code, languageName(code)]).sort((a, b) => a[1].localeCompare(b[1]));
  const isNarrowed = ongoingOnly || mediaType !== 'all' || language || genres.length > 0;
  const showAll = () => { setOngoingOnly(false); setMediaType('all'); setLanguage(''); setGenres([]); };

  return (
    <div>
      <SearchBar onAdded={reload} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
        <h1 className="page-title">Watchlist <span className="muted" style={{ fontSize: 16 }}>({total})</span></h1>
        <ToggleGroup label="Type" options={MEDIA_TYPES} value={mediaType} onChange={setMediaType} />
        {(ongoingCount > 0 || ongoingOnly) && (
          <button onClick={() => setOngoingOnly(o => !o)} aria-pressed={ongoingOnly}
            className={`btn btn-ghost btn-sm btn-ongoing ${ongoingOnly ? 'is-on' : ''}`}>
            <span className="ongoing-dot" />
            Ongoing ({ongoingCount})
          </button>
        )}
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <select value={sort} onChange={e => setSort(e.target.value)} aria-label="Sort by" className="input input-sm input-auto">
            {SORTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <select value={language} onChange={e => setLanguage(e.target.value)} aria-label="Language" className="input input-sm input-auto">
            <option value="">All languages</option>
            {languages.map(([code, label]) => <option key={code} value={code}>{label}</option>)}
          </select>
          <button onClick={() => setShowGenres(s => !s)} aria-expanded={showGenres} className="btn btn-ghost btn-sm">
            Genres{genres.length > 0 && ` (${genres.length})`}
          </button>
          {isNarrowed && <button onClick={showAll} className="btn btn-ghost btn-sm">Clear</button>}
        </div>
      </div>

      {showGenres && (
        <div className="panel" style={{ padding: 16, marginBottom: 20 }}>
          <GenrePicker value={genres} onChange={setGenres} />
        </div>
      )}

      <MovieGrid
        empty={isNarrowed ? 'Nothing on your watchlist matches these filters.'
          : 'Your watchlist is empty. Search for movies above to add them.'}
        renderActions={(m, openForm) => (
          <>
            {m.watch_status === 'ongoing' && <span className="tag-ongoing">Ongoing</span>}
            <button onClick={openForm} className="btn btn-primary btn-sm">
              {m.watch_status === 'ongoing' ? 'Continue' : 'Mark Watched'}
            </button>
          </>
        )}
      />
    </div>
  );
}
