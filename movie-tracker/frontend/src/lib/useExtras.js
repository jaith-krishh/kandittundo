import { useEffect, useState } from 'react';
import { getProviders, getTrailer } from '../api';

// Trailer and streaming services of a title. Film cards work without them, so failures are ignored.
export function useExtras(movie) {
  const id = movie?.movie_id;
  const type = movie?.media_type || 'movie';
  const [extras, setExtras] = useState({});

  useEffect(() => {
    setExtras({});
    if (!id) return;
    let current = true;
    const add = (part) => { if (current) setExtras(prev => ({ ...prev, ...part })); };
    getTrailer(id, type).then(d => add({ trailer: d.key }), () => {});
    getProviders(id, type).then(d => add({ watch: d }), () => {}); // { country, providers }
    return () => { current = false; };
  }, [id, type]);

  return extras;
}
