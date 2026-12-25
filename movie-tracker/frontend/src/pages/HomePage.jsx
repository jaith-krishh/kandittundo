import { useEffect, useState } from 'react';
import { getMovies, getHome, errorMessage } from '../api';
import MovieModal from '../components/MovieModal';
import PersonPhoto from '../components/PersonPhoto';
import Poster from '../components/Poster';
import Row from '../components/Row';
import SearchBar from '../components/SearchBar';
import TitleCard from '../components/TitleCard';
import TitleModal from '../components/TitleModal';
import ToggleGroup from '../components/ToggleGroup';
import { useMovies } from '../context/MovieContext';
import { mediaKey } from '../lib/media';
import { useNav } from '../lib/nav';
import { useData } from '../lib/useData';

const MOVIE_LANGUAGES = [['all', 'All'], ['en', 'English'], ['ml', 'Malayalam'], ['ta', 'Tamil'], ['hi', 'Hindi']];
const DIRECTOR_LANGUAGES = [['', 'For you'], ...MOVIE_LANGUAGES.slice(1), ['te', 'Telugu'], ['kn', 'Kannada']];

// A small look at one of the user's lists
function ListPeek({ status, title, sortBy, ongoing, onSelect }) {
  const { revision } = useMovies();
  const { openPage } = useNav();
  const { data, error, retry } = useData(`peek:${status}`, () => getMovies({ status, sortBy, ongoing, limit: 6 }), revision);
  return (
    <section className="panel list-peek" aria-label={title}>
      <button type="button" className="list-peek-head" onClick={() => openPage(status)}>
        <strong>{title}</strong>
        <span className="muted">{data ? data.total : ''}</span>
        <span className="list-peek-more">See all ›</span>
      </button>
      {data?.movies.length > 0 ? (
        <div className="list-peek-posters">
          {data.movies.map(m => (
            <button key={m._id} type="button" onClick={() => onSelect(m)} aria-label={m.title} title={m.title}>
              <Poster movie={m} width="100%" radius={6} style={{ aspectRatio: '2/3' }} />
            </button>
          ))}
        </div>
      ) : error
        ? <button type="button" className="btn btn-ghost btn-sm" onClick={retry}>Could not load. Try again</button>
        : <p className="muted" style={{ fontSize: 13 }}>{data ? 'Nothing here yet. Search above to add something.' : 'Loading...'}</p>}
    </section>
  );
}

function Directors() {
  const { openPerson } = useNav();
  const [language, setLanguage] = useState('');
  const { data, ...status } = useData(`directors:${language}`, () => getHome('directors', language ? { lang: language } : {}));
  return (
    <Row title="Directors" data={data} {...status}
      controls={<ToggleGroup label="Directors" options={DIRECTOR_LANGUAGES} value={language} onChange={setLanguage} />}
      empty={language ? 'No directors found.' : 'Directors of the films you add will show up here. Pick a language to see well-known ones.'}>
      {data?.map(d => (
        <button key={d.person_id} type="button" className="person-card" onClick={() => openPerson(d.person_id)}>
          <PersonPhoto person={d} size={96} />
          <span className="person-card-name">{d.name}</span>
          <span className="ellipsis muted title-card-note">{d.known_for.join(', ')}</span>
        </button>
      ))}
    </Row>
  );
}

const shortDate = (date) => new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

// Two separately loaded lists shown in one row. Shows what is there already, and an error only
// when a part failed and the other has nothing to show.
function together(sources, lists) {
  const all = lists.flatMap(l => l || []);
  const waiting = sources.some(s => !s.data && !s.error);
  const error = sources.some(s => s.error);
  return {
    data: all.length || (!waiting && !error) ? all : undefined,
    error,
    retry: () => sources.filter(s => s.error).forEach(s => s.retry())
  };
}

export default function HomePage() {
  const { revision, findSaved, isHidden, setTitleHidden } = useMovies();
  // Follow the user's lists, but don't reshuffle while they are being looked at
  const [openedAt] = useState(revision);
  const suggestions = useData('suggestions', () => getHome('suggestions'), openedAt);
  const newMovies = useData('new-movies', () => getHome('new-movies'), openedAt);
  const newSeries = useData('new-series', () => getHome('new-series'), openedAt);
  const newSeasons = useData('new-seasons', () => getHome('new-seasons'), revision);
  const upcomingMovies = useData('upcoming-movies', () => getHome('upcoming-movies'), openedAt);
  const upcomingSeasons = useData('upcoming-seasons', () => getHome('upcoming-seasons'), revision);
  const [language, setLanguage] = useState('all');
  const [comingLanguage, setComingLanguage] = useState('all');
  const [notice, setNotice] = useState(null); // after "Not interested": { movie } or { error }
  const [title, setTitle] = useState(null); // any film or show
  const [entry, setEntry] = useState(null); // one of the user's own

  // The server leaves out watched and hidden titles; this also drops the ones from just now
  const wanted = (titles) => titles?.filter(m => findSaved(m)?.status !== 'watched' && !isHidden(m));
  const suggested = wanted(suggestions.data?.items);
  const newShows = wanted(newSeries.data);
  const inLanguage = (code) => (m) => code === 'all' || m.original_language === code;
  const movies = wanted(newMovies.data)?.filter(inLanguage(language));

  // One row: seasons of the user's shows first, then series they may like
  const series = together([newSeasons, newSeries], [newSeasons.data, newShows]);

  // Seasons and films by date. The season's date matters, not when the show began.
  const comingDate = (m) => m.new_season?.air_date || m.release_date;
  const coming = together([upcomingSeasons, upcomingMovies], [upcomingSeasons.data, wanted(upcomingMovies.data)]);
  const comingUp = coming.data?.filter(inLanguage(comingLanguage)).sort((a, b) => comingDate(a).localeCompare(comingDate(b)));

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 8000);
    return () => clearTimeout(timer);
  }, [notice]);

  const hide = async (movie, hidden) => {
    setNotice(hidden ? { movie } : null);
    try {
      await setTitleHidden(movie, hidden);
    } catch (err) {
      setNotice({ error: errorMessage(err, 'Could not save that. Please try again.') });
    }
  };
  const card = (m, note) => (
    <TitleCard key={mediaKey(m)} movie={m} onClick={() => setTitle(m)} note={note} onHide={() => hide(m, true)} />
  );
  const seasonCard = (m, note) => (
    <TitleCard key={`season-${m._id}`} movie={m} onClick={() => setEntry(m)} tag={`Season ${m.new_season.number}`} note={note} />
  );

  return (
    <div>
      <SearchBar withPeople />

      <div className="list-peeks">
        <ListPeek status="watchlist" title="Watchlist" sortBy="date_added" onSelect={setEntry} />
        <ListPeek status="watched" title="Watched" sortBy="date_watched" ongoing="last" onSelect={setEntry} />
      </div>

      <Row title={suggestions.data?.personal === false ? 'Popular Right Now' : 'Suggested for You'}
        {...suggestions} data={suggested}
        empty="Nothing to suggest yet. Add a few films you like.">
        {suggested?.map(m => card(m, m.because && `Like ${m.because}`))}
      </Row>

      <Row title="New Movies" {...newMovies} data={movies} empty="No new releases found in this language."
        controls={<ToggleGroup label="Language" options={MOVIE_LANGUAGES} value={language} onChange={setLanguage} />}>
        {movies?.map(m => card(m))}
      </Row>

      <Row title="New Series & Seasons" {...series} empty="No new series right now.">
        {series.data?.map(m => m.new_season ? seasonCard(m, `Out ${shortDate(m.new_season.air_date)}`) : card(m))}
      </Row>

      <Row title="Coming Soon" {...coming} data={comingUp} empty="Nothing announced in this language yet."
        controls={<ToggleGroup label="Coming soon language" options={MOVIE_LANGUAGES} value={comingLanguage} onChange={setComingLanguage} />}>
        {comingUp?.map(m => m.new_season ? seasonCard(m, shortDate(comingDate(m))) : card(m, shortDate(comingDate(m))))}
      </Row>

      <Directors />

      {notice && (
        <div className="notice" role="status">
          {notice.error || <>
            <span className="ellipsis">{`"${notice.movie.title}" won't be suggested again.`}</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => hide(notice.movie, false)}>Undo</button>
          </>}
          <button type="button" className="notice-close" onClick={() => setNotice(null)} aria-label="Dismiss">×</button>
        </div>
      )}

      {title && <TitleModal movie={title} onClose={() => setTitle(null)} />}
      {entry && <MovieModal movie={entry} onClose={() => setEntry(null)} />}
    </div>
  );
}
