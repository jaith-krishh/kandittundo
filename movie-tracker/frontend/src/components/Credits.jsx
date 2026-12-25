import { useNav } from '../lib/nav';

function People({ label, people }) {
  const { openPerson } = useNav();
  if (!people?.length) return null;
  return (
    <div className="credits">
      <span className="muted">{label}: </span>
      {people.map((p, i) => (
        <span key={p.person_id}>
          {i > 0 && ', '}
          <button type="button" className="link-button" onClick={() => openPerson(p.person_id)}>{p.name}</button>
        </span>
      ))}
    </div>
  );
}

// Who made a title and who is in it. Every name opens that person's films.
export default function Credits({ movie, details }) {
  if (!details.directors?.length && !details.cast?.length) return null;
  return (
    <div style={{ marginBottom: 12 }}>
      <People label={movie.media_type === 'tv' ? 'Created by' : 'Director'} people={details.directors} />
      <People label="Cast" people={details.cast} />
    </div>
  );
}
