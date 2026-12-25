import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { getMovies, getMovieIndex, addMovie, updateMovie, deleteMovie, hideTitle, unhideTitle } from '../api';
import { mediaKey } from '../lib/media';

const MovieContext = createContext();

const EMPTY_LIST = { movies: [], total: 0, loading: true, loadingMore: false, error: false };

const isOngoing = (movie) => movie.status === 'watchlist' && movie.watch_status === 'ongoing';
// Whether a title is still on the page loaded with these filters
const belongs = (movie, { status, ongoing, watchStatus }) =>
  (!status || movie.status === status || (ongoing && isOngoing(movie))) && (!watchStatus || movie.watch_status === watchStatus);

export function MovieProvider({ children }) {
  // The page of titles on screen
  const [list, setList] = useState(EMPTY_LIST);
  // A few fields about every saved title, for "already added" badges and counts
  const [index, setIndex] = useState([]);
  // Goes up with every change to the user's lists, so other views know when to load again
  const [revision, setRevision] = useState(0);
  const changed = () => setRevision(n => n + 1);
  // Titles marked "Not interested" since the site was opened; the server leaves out the older ones
  const [hidden, setHidden] = useState(() => new Set());
  const params = useRef({});
  // Only the newest request may update the list; older answers belong to a page or filter the user already left
  const latestFetch = useRef(0);

  const refreshIndex = useCallback(async () => {
    try {
      setIndex(await getMovieIndex());
    } catch (err) {
      console.error('Could not load your list', err);
    }
  }, []);

  useEffect(() => { refreshIndex(); }, [refreshIndex]);

  const fetchMovies = useCallback(async (newParams) => {
    const id = ++latestFetch.current;
    params.current = newParams;
    setList(prev => ({ ...prev, loading: true, loadingMore: false, error: false }));
    try {
      const { movies, total } = await getMovies(newParams);
      if (id === latestFetch.current) setList({ ...EMPTY_LIST, movies, total, loading: false });
    } catch (err) {
      console.error('Could not load movies', err);
      if (id === latestFetch.current) setList({ ...EMPTY_LIST, loading: false, error: true });
    }
  }, []);

  const reload = useCallback(() => fetchMovies(params.current), [fetchMovies]);
  const clearList = useCallback(() => { latestFetch.current++; setList(EMPTY_LIST); }, []);

  const loadMore = async () => {
    if (list.loading || list.loadingMore || list.movies.length >= list.total) return;
    const id = ++latestFetch.current;
    setList(prev => ({ ...prev, loadingMore: true, error: false }));
    try {
      const { movies, total } = await getMovies({ ...params.current, offset: list.movies.length });
      if (id !== latestFetch.current) return;
      setList(prev => {
        const have = new Set(prev.movies.map(m => m._id));
        const fresh = movies.filter(m => !have.has(m._id));
        // An empty page means the list shrank meanwhile (e.g. in another tab); stop asking
        return { ...prev, movies: [...prev.movies, ...fresh], loadingMore: false,
          total: fresh.length ? total : prev.movies.length };
      });
    } catch (err) {
      console.error('Could not load more movies', err);
      if (id === latestFetch.current) setList(prev => ({ ...prev, loadingMore: false, error: true }));
    }
  };

  const dropFromList = (id) => setList(prev => prev.movies.some(m => m._id === id)
    ? { ...prev, movies: prev.movies.filter(m => m._id !== id), total: prev.total - 1 }
    : prev);

  // Every add goes through here so the "already added" badges stay in sync
  const addEntry = async (movieData) => {
    const movie = await addMovie(movieData);
    setIndex(prev => [...prev, movie]);
    changed();
    return movie;
  };

  const addToWatchlist = (movieData) => addEntry({ ...movieData, status: 'watchlist' });

  const editMovie = async (id, changes) => {
    const movie = await updateMovie(id, changes);
    setIndex(prev => prev.map(m => m._id === id ? movie : m));
    changed();
    // A title that moved to the other list no longer belongs on this page
    if (!belongs(movie, params.current)) dropFromList(id);
    else setList(prev => ({ ...prev, movies: prev.movies.map(m => m._id === id ? movie : m) }));
    return movie;
  };

  const markWatched = (id, details) =>
    editMovie(id, { date_watched: new Date().toISOString(), ...details, status: 'watched' });

  const removeMovie = async (id) => {
    await deleteMovie(id);
    setIndex(prev => prev.filter(m => m._id !== id));
    changed();
    dropFromList(id);
  };

  const isHidden = (movie) => hidden.has(mediaKey(movie));
  // At once on screen, and back again if the server didn't get it
  const setTitleHidden = async (movie, hide) => {
    const update = (add) => setHidden(prev => {
      const next = new Set(prev);
      if (add) next.add(mediaKey(movie)); else next.delete(mediaKey(movie));
      return next;
    });
    update(hide);
    try {
      await (hide ? hideTitle(movie) : unhideTitle(movie));
    } catch (err) {
      update(!hide);
      throw err;
    }
  };

  const byKey = useMemo(() => new Map(index.map(m => [mediaKey(m), m])), [index]);
  const findSaved = (movie) => byKey.get(mediaKey(movie));

  return (
    <MovieContext.Provider value={{
      ...list, index, revision, findSaved, refreshIndex, fetchMovies, reload, clearList, loadMore,
      addEntry, addToWatchlist, markWatched, editMovie, removeMovie, isHidden, setTitleHidden
    }}>
      {children}
    </MovieContext.Provider>
  );
}

export const useMovies = () => useContext(MovieContext);

// Loads a list page and reloads it whenever the filters change
export function useMovieList(filters) {
  const context = useMovies();
  const { fetchMovies, clearList } = context;
  const key = JSON.stringify(filters);
  const firstLoad = useRef(true);

  // Before the first paint, so the previous page's titles never flash up
  useLayoutEffect(() => { clearList(); firstLoad.current = true; }, [clearList]);

  useEffect(() => {
    // Short delay so typing in a filter doesn't send a request per keystroke
    const timer = setTimeout(() => fetchMovies(JSON.parse(key)), firstLoad.current ? 0 : 300);
    firstLoad.current = false;
    return () => clearTimeout(timer);
  }, [key, fetchMovies]);

  return context;
}
