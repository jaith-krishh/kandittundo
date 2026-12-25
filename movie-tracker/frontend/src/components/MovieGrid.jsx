import { useState } from 'react';
import { useMovies } from '../context/MovieContext';
import ListStatus from './ListStatus';
import MovieCard from './MovieCard';
import MovieModal from './MovieModal';

// The poster grid used by Watchlist and Watched, with the details window and paging.
// renderActions(movie, open) adds buttons to each card.
export default function MovieGrid({ empty, renderActions }) {
  const { movies } = useMovies();
  const [selected, setSelected] = useState(null);
  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 16 }}>
        {movies.map(m => (
          <MovieCard key={m._id} movie={m} onClick={() => setSelected(m)} actions={renderActions?.(m, () => setSelected(m))} />
        ))}
      </div>
      <ListStatus empty={empty} />
      {selected && <MovieModal movie={selected} onClose={() => setSelected(null)} />}
    </>
  );
}
