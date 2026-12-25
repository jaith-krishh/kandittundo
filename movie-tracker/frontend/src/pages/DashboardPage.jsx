import { useEffect, useState } from 'react';
import { getStats } from '../api';
import { languageName } from '../lib/constants';
import { formatDate, utcOffset } from '../lib/dates';
import { ColumnChart, RowChart } from '../components/BarChart';
import Poster from '../components/Poster';
import ToggleGroup from '../components/ToggleGroup';

// "2026-12" → "Dec" or "December 2026"
const month = (key, options) => {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', options);
};
const shortMonth = (key) => month(key, { month: 'short' });
const longMonth = (key) => month(key, { month: 'long', year: 'numeric' });

function Panel({ title, action, wide, children }) {
  return (
    <section className="panel" style={{ padding: 20, ...(wide && { gridColumn: '1 / -1' }) }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
        <h2 style={{ fontSize: 16, fontWeight: 600 }}>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [failed, setFailed] = useState(false);
  const [period, setPeriod] = useState('months');

  useEffect(() => { getStats(utcOffset()).then(setStats).catch(() => setFailed(true)); }, []);

  if (failed) return <div className="empty-state">Could not load your stats. Please refresh the page.</div>;
  if (!stats) return <p className="muted">Loading stats...</p>;

  const tiles = [
    ['Total Watched', stats.total],
    ['Films', stats.movies],
    ['TV Shows', stats.tv],
    ['Avg Rating', stats.avgRating ?? 'N/A'],
    ['Top Genre', stats.genres[0]?.name || 'N/A']
  ];

  return (
    <div>
      <h1 className="page-title" style={{ marginBottom: 24 }}>Dashboard</h1>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 16, marginBottom: 16 }}>
        {tiles.map(([label, value]) => (
          <div key={label} className="panel" style={{ padding: '20px 12px', textAlign: 'center' }}>
            <div className="ellipsis" style={{ fontSize: 28, fontWeight: 700 }}>{value}</div>
            <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>{label}</div>
          </div>
        ))}
      </div>

      {stats.total === 0 ? <div className="empty-state">Mark something as watched to see your stats.</div> : (
        <div className="chart-grid">
          {stats.years.length > 0 && (
            <Panel wide title="Watched Over Time" action={
              <ToggleGroup label="Period" value={period} onChange={setPeriod} options={[['months', 'Last 12 months'], ['years', 'By year']]} />
            }>
              {period === 'months'
                ? <ColumnChart data={stats.months} label={shortMonth} fullLabel={longMonth} />
                : <ColumnChart data={stats.years} />}
            </Panel>
          )}
          {stats.ratings.length > 0 && (
            <Panel title="Your Ratings"><ColumnChart data={stats.ratings} fullLabel={n => `Rated ${n} / 10`} /></Panel>
          )}
          {stats.decades.length > 0 && (
            <Panel title="Release Decades"><ColumnChart data={stats.decades} /></Panel>
          )}
          {stats.genres.length > 0 && <Panel title="Most Watched Genres"><RowChart data={stats.genres} /></Panel>}
          {stats.languages.length > 0 && <Panel title="Languages"><RowChart data={stats.languages} label={languageName} /></Panel>}

          <Panel wide title="Recently Watched">
            {stats.recent.map(m => (
              <div key={m._id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderTop: '1px solid var(--border)' }}>
                <Poster movie={m} width={36} height={54} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 500 }}>{m.title}</div>
                  <div className="muted" style={{ fontSize: 12 }}>{formatDate(m.date_watched)}</div>
                </div>
                {m.rating != null && <span style={{ color: 'var(--gold)', fontWeight: 600 }}>{m.rating}</span>}
              </div>
            ))}
          </Panel>
        </div>
      )}
    </div>
  );
}
