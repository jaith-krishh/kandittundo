import { useState } from 'react';
import { getMovies, getHome } from '../api';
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
function ListPeek({ status, title, sortBy, onSelect }) {
  const { revision } = useMovies();
  const { openPage } = useNav();
  const { data, error, retry } = useData(`peek:${status}`, () => getMovies({ status, sortBy, limit: 6 }), revision);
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

export default function HomePage() {
  const { revision, findSaved } = useMovies();
  // Follow the user's lists, but don't reshuffle while they are being looked at
  const [openedAt] = useState(revision);
  const suggestions = useData('suggestions', () => getHome('suggestions'), openedAt);
  const newMovies = useData('new-movies', () => getHome('new-movies'), openedAt);
  const newSeries = useData('new-series', () => getHome('new-series'), openedAt);
  const newSeasons = useData('new-seasons', () => getHome('new-seasons'), revision);
  const [language, setLanguage] = useState('all');
  const [title, setTitle] = useState(null); // any film or show
  const [entry, setEntry] = useState(null); // one of the user's own

  // The server leaves out watched titles; this also drops the ones marked as watched just now
  const unwatched = (titles) => titles?.filter(m => findSaved(m)?.status !== 'watched');
  const suggested = unwatched(suggestions.data?.items);
  const newShows = unwatched(newSeries.data);
  const movies = unwatched(newMovies.data)?.filter(m => language === 'all' || m.original_language === language);

  // One row: seasons of the user's shows first, then series they may like
  const seasons = newSeasons.data || [];
  const waiting = [newSeasons, newSeries].some(d => !d.data && !d.error);
  const series = !waiting || seasons.length || newShows?.length ? [...seasons, ...(newShows || [])] : undefined;
  const seriesFailed = newSeries.error || newSeasons.error;

  return (
    <div>
      <SearchBar withPeople />

      <div className="list-peeks">
        <ListPeek status="watchlist" title="Watchlist" sortBy="date_added" onSelect={setEntry} />
        <ListPeek status="watched" title="Watched" sortBy="date_watched" onSelect={setEntry} />
      </div>

      <Row title={suggestions.data?.personal === false ? 'Popular Right Now' : 'Suggested for You'}
        {...suggestions} data={suggested}
        empty="Nothing to suggest yet. Add a few films you like.">
        {suggested?.map(m => (
          <TitleCard key={mediaKey(m)} movie={m} onClick={() => setTitle(m)} note={m.because && `Like ${m.because}`} />
        ))}
      </Row>

      <Row title="New Movies" {...newMovies} data={movies} empty="No new releases found in this language."
        controls={<ToggleGroup label="Language" options={MOVIE_LANGUAGES} value={language} onChange={setLanguage} />}>
        {movies?.map(m => <TitleCard key={mediaKey(m)} movie={m} onClick={() => setTitle(m)} />)}
      </Row>

      <Row title="New Series & Seasons" data={series?.length || !seriesFailed ? series : undefined} error={seriesFailed}
        retry={() => { newSeries.retry(); newSeasons.retry(); }} empty="No new series right now.">
        {seasons.map(m => (
          <TitleCard key={`season-${m._id}`} movie={m} onClick={() => setEntry(m)}
            tag={`Season ${m.new_season.number}`} note={`Out ${shortDate(m.new_season.air_date)}`} />
        ))}
        {newShows?.map(m => <TitleCard key={mediaKey(m)} movie={m} onClick={() => setTitle(m)} />)}
      </Row>

      <Directors />

      {title && <TitleModal movie={title} onClose={() => setTitle(null)} />}
      {entry && <MovieModal movie={entry} onClose={() => setEntry(null)} />}
    </div>
  );
}
