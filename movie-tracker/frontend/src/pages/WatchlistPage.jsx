import { useState } from 'react';
import { useMovieList } from '../context/MovieContext';
import MovieGrid from '../components/MovieGrid';
import SearchBar from '../components/SearchBar';
import ToggleGroup, { MEDIA_TYPES } from '../components/ToggleGroup';

export default function WatchlistPage() {
  const [ongoingOnly, setOngoingOnly] = useState(false);
  const [mediaType, setMediaType] = useState('all');
  const { total, index, reload } = useMovieList({
    status: 'watchlist',
    ...(mediaType !== 'all' && { mediaType }),
    ...(ongoingOnly && { watchStatus: 'ongoing' })
  });

  const ongoingCount = index.filter(m => m.status === 'watchlist' && m.watch_status === 'ongoing'
    && (mediaType === 'all' || m.media_type === mediaType)).length;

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
      </div>

      <MovieGrid
        empty={ongoingOnly ? 'No ongoing TV shows.'
          : mediaType !== 'all' ? 'Nothing of this type on your watchlist.'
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
