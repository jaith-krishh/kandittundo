import { useEffect, useRef } from 'react';
import { useMovies } from '../context/MovieContext';

// Goes under a list: loading, error and empty messages, plus the next page when the end scrolls into view
export default function ListStatus({ empty }) {
  const { movies, total, loading, loadingMore, error, loadMore, reload } = useMovies();
  const endRef = useRef(null);
  const latestLoadMore = useRef(loadMore);
  useEffect(() => { latestLoadMore.current = loadMore; });

  const hasMore = !loading && !error && movies.length < total;

  // Re-created after every page, so a screen that is still not full keeps loading
  useEffect(() => {
    if (!hasMore || !endRef.current || !window.IntersectionObserver) return;
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) latestLoadMore.current(); },
      { rootMargin: '600px' }
    );
    observer.observe(endRef.current);
    return () => observer.disconnect();
  }, [hasMore, movies.length]);

  if (error) return (
    <div className="empty-state">
      <p style={{ marginBottom: 12 }}>Could not load your list. Check your connection.</p>
      <button onClick={movies.length ? loadMore : reload} className="btn btn-ghost btn-sm">Try again</button>
    </div>
  );
  if (loading) return movies.length ? null : <p className="muted">Loading...</p>;
  if (!movies.length) return <div className="empty-state"><p>{empty}</p></div>;
  if (!hasMore) return null;
  return (
    <div ref={endRef} style={{ textAlign: 'center', padding: '24px 0' }}>
      <button onClick={loadMore} disabled={loadingMore} className="btn btn-ghost btn-sm">
        {loadingMore ? 'Loading...' : `Show more (${total - movies.length} left)`}
      </button>
    </div>
  );
}
