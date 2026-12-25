import { useEffect, useState } from 'react';
import { getStats } from '../api';
import { languageName } from '../lib/constants';
import { formatDate, longMonth, shortMonth, utcOffset } from '../lib/dates';
import { ColumnChart, RowChart } from '../components/BarChart';
import Panel, { Tiles } from '../components/Panel';
import Poster from '../components/Poster';
import ToggleGroup from '../components/ToggleGroup';
import { useNav } from '../lib/nav';

// In January there is little to look back on yet, so offer the year before
const reviewYear = () => new Date().getFullYear() - (new Date().getMonth() === 0 ? 1 : 0);

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [failed, setFailed] = useState(false);
  const [period, setPeriod] = useState('months');
  const { openPage } = useNav();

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
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 24 }}>
        <h1 className="page-title">Dashboard</h1>
        <button type="button" className="btn btn-primary" onClick={() => openPage(`year/${reviewYear()}`)}>Your {reviewYear()} in Review</button>
      </div>

      <Tiles tiles={tiles} />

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
