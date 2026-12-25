import { useCallback, useEffect, useRef, useState } from 'react';

const MAX_AGE_MS = 10 * 60 * 1000;
const MAX_ENTRIES = 60;
const store = new Map();
let session = 0;

// On logout: the next person to sign in must not see any of it
export function clearData() {
  session++;
  store.clear();
}

// For something that was changed elsewhere: the next page that shows it loads it again
export const forgetData = (key) => store.delete(key);

// Loads something and remembers it, so going back to a page shows it at once.
// A new `version` loads it again, with the old data on screen until the answer is there.
export function useData(key, load, version = 0) {
  const [state, setState] = useState({ key, data: store.get(key)?.data, error: false });
  const [attempt, setAttempt] = useState(0);
  const latestLoad = useRef(load);
  useEffect(() => { latestLoad.current = load; });

  useEffect(() => {
    const saved = store.get(key);
    setState({ key, data: saved?.data, error: false });
    if (saved && saved.version === version && Date.now() - saved.at < MAX_AGE_MS) return;
    let current = true;
    const startedIn = session;
    latestLoad.current().then(data => {
      if (startedIn === session) {
        store.delete(key);
        store.set(key, { data, version, at: Date.now() });
        if (store.size > MAX_ENTRIES) store.delete(store.keys().next().value);
      }
      if (current) setState({ key, data, error: false });
    }, err => {
      console.error('Could not load', key, err);
      if (current) setState(prev => ({ ...prev, error: true }));
    });
    return () => { current = false; };
  }, [key, version, attempt]);

  const retry = useCallback(() => setAttempt(n => n + 1), []);
  // Right after the key changes, the state still belongs to the old one
  const now = state.key === key ? state : { data: store.get(key)?.data, error: false };
  return { data: now.data, error: now.error, retry };
}
