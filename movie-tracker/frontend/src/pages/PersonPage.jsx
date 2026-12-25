import { useState } from 'react';
import { getPerson } from '../api';
import PersonPhoto from '../components/PersonPhoto';
import TitleCard from '../components/TitleCard';
import TitleModal from '../components/TitleModal';
import ToggleGroup, { MEDIA_TYPES } from '../components/ToggleGroup';
import { useMovies } from '../context/MovieContext';
import { mediaKey } from '../lib/media';
import { SORTS, sortTitles } from '../lib/sortTitles';
import { useData } from '../lib/useData';

// All films of a director or actor
export default function PersonPage({ personId }) {
  const { data: person, error, retry } = useData(`person:${personId}`, () => getPerson(personId));
  const { findSaved } = useMovies();
  const [chosenJob, setJob] = useState(null);
  const [mediaType, setMediaType] = useState('all');
  const [sort, setSort] = useState('newest');
  const [title, setTitle] = useState(null);

  if (!person) return error
    ? <div className="empty-state"><p style={{ marginBottom: 12 }}>Could not load this person.</p>
        <button type="button" onClick={retry} className="btn btn-ghost btn-sm">Try again</button></div>
    : <p className="muted">Loading...</p>;

  const jobs = [['directed', 'Directed'], ['acted', 'Acted in']].filter(([job]) => person[job].length);
  const job = chosenJob || (person.department === 'Directing' || !person.acted.length ? 'directed' : 'acted');
  const all = person[job];
  const titles = sortTitles(all.filter(m => mediaType === 'all' || m.media_type === mediaType), sort);
  const watched = all.filter(m => findSaved(m)?.status === 'watched').length;

  return (
    <div>
      <div className="person-head">
        <PersonPhoto person={person} size={120} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <h1 style={{ fontSize: 28, fontWeight: 700 }}>{person.name}</h1>
          <p className="muted" style={{ fontSize: 13, margin: '4px 0 8px' }}>
            {all.length} {all.length === 1 ? 'title' : 'titles'} · you've watched {watched}
          </p>
          {person.biography && <p className="overview" style={{ maxWidth: 760 }}>{person.biography}</p>}
        </div>
      </div>

      <div className="person-filters">
        {jobs.length > 1 && <ToggleGroup label="Job" options={jobs} value={job} onChange={setJob} />}
        <ToggleGroup label="Type" options={MEDIA_TYPES} value={mediaType} onChange={setMediaType} />
        <select value={sort} onChange={e => setSort(e.target.value)} aria-label="Sort by" className="input input-sm input-auto">
          {SORTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>

      {titles.length
        ? <div className="title-grid">
            {titles.map(m => <TitleCard key={mediaKey(m)} movie={m} onClick={() => setTitle(m)} note={m.role && `as ${m.role}`} />)}
          </div>
        : <div className="empty-state"><p>Nothing here.</p></div>}

      {title && <TitleModal movie={title} onClose={() => setTitle(null)} />}
    </div>
  );
}
