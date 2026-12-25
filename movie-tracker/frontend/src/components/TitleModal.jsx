import { useEffect, useState } from 'react';
import { getMovie } from '../api';
import { useMovies } from '../context/MovieContext';
import MovieModal from './MovieModal';
import SearchPreviewModal from './SearchPreviewModal';

// Opens the right film card: the user's own entry when the title is saved, otherwise a preview to add it
export default function TitleModal({ movie, onClose }) {
  const { findSaved } = useMovies();
  const [savedId] = useState(() => findSaved(movie)?._id);
  const [entry, setEntry] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!savedId) return;
    let current = true;
    getMovie(savedId).then(m => { if (current) setEntry(m); }, () => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [savedId]);

  if (!savedId || failed) return <SearchPreviewModal movie={movie} onClose={onClose} />;
  return entry && <MovieModal movie={entry} onClose={onClose} />;
}
