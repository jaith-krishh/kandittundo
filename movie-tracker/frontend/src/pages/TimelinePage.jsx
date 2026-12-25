import { useMovieList } from '../context/MovieContext';
import ListStatus from '../components/ListStatus';
import Poster from '../components/Poster';

const FILTERS = { status: 'watched', sortBy: 'date_watched', sortOrder: 'desc' };
const monthOf = (date) => new Date(date).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
const dayOf = (date) => new Date(date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

export default function TimelinePage() {
  const { movies } = useMovieList(FILTERS);

  const months = {};
  for (const m of movies) {
    if (m.date_watched) (months[monthOf(m.date_watched)] ??= []).push(m);
  }

  return (
    <div>
      <h1 className="page-title" style={{ marginBottom: 24 }}>Timeline</h1>
      {Object.entries(months).map(([month, films]) => (
        <div key={month} style={{ marginBottom: 32 }}>
          <div style={{
            fontSize: 14, fontWeight: 600, color: 'var(--accent)',
            marginBottom: 12, paddingBottom: 8, borderBottom: '1px solid var(--border)'
          }}>{month}</div>
          <div className="list-stack">
            {films.map(m => (
              <div key={m._id} className="list-row">
                <div style={{ width: 3, alignSelf: 'stretch', background: 'var(--accent)', borderRadius: 2, flexShrink: 0 }} />
                <Poster movie={m} width={40} height={60} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600 }}>{m.title}</div>
                  <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>{dayOf(m.date_watched)}</div>
                  {m.genres.length > 0 && (
                    <div style={{ display: 'flex', gap: 4, marginTop: 6, flexWrap: 'wrap' }}>
                      {m.genres.slice(0, 3).map(g => <span key={g} className="badge">{g}</span>)}
                    </div>
                  )}
                </div>
                <div style={{ textAlign: 'right' }}>
                  {m.rating != null && <div style={{ color: 'var(--gold)', fontWeight: 700 }}>{m.rating}</div>}
                  {m.rewatch_value && <div className="muted" style={{ fontSize: 11, marginTop: 4 }}>Rewatch: {m.rewatch_value}</div>}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
      <ListStatus empty="No watched movies yet." />
    </div>
  );
}
