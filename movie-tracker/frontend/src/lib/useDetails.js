import { useEffect, useState } from 'react';
import { getDetails } from '../api';

// Overview, rating and season count of a title. `loaded` also turns true when the request
// fails, since everything still works without these extras.
export function useDetails(movie) {
  const id = movie?.movie_id;
  const type = movie?.media_type || 'movie';
  const [state, setState] = useState(null); // { id, type, details }

  useEffect(() => {
    if (!id) return;
    let current = true;
    const done = (details) => { if (current) setState({ id, type, details }); };
    getDetails(id, type).then(done, () => done({}));
    return () => { current = false; };
  }, [id, type]);

  const loaded = state?.id === id && state?.type === type;
  return { details: loaded ? state.details : {}, loaded };
}
