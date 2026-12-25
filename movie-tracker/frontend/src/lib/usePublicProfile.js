import { useEffect, useState } from 'react';
import { getPublicProfile } from '../api';

// Returns { data } once loaded, { error } if that failed, and neither while loading
export function usePublicProfile(username) {
  const [state, setState] = useState({});
  useEffect(() => {
    let current = true;
    getPublicProfile(username)
      .then(data => { if (current) setState({ data }); })
      .catch(err => {
        if (current) setState({ error: err.response?.status === 404 ? 'User not found.' : 'Could not load this profile. Please try again.' });
      });
    return () => { current = false; };
  }, [username]);
  return state;
}
