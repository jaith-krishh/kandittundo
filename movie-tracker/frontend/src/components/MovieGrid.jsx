import { useState } from 'react';
import { useMovies } from '../context/MovieContext';
import ListStatus from './ListStatus';
import MovieCard from './MovieCard';
import MovieModal from './MovieModal';

// The poster grid used by Watchlist and Watched, with the details window and paging.
// renderActions(movie, openForm) adds buttons to each card; openForm goes straight to the rating form.
export default function MovieGrid({ empty, renderActions }) {
  const { movies } = useMovies();
  const [selected, setSelected] = useState(null); // { movie, view }
  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 16 }}>
        {movies.map(m => (
          <MovieCard key={m._id} movie={m} onClick={() => setSelected({ movie: m, view: 'info' })}
            actions={renderActions?.(m, () => setSelected({ movie: m, view: 'rate' }))} />
        ))}
      </div>
      <ListStatus empty={empty} />
      {selected && <MovieModal movie={selected.movie} initialView={selected.view} onClose={() => setSelected(null)} />}
    </>
  );
}
