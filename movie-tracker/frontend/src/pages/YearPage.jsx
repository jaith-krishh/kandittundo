import { useState } from 'react';
import { getYearPeople, getYearReview } from '../api';
import { ColumnChart, RowChart } from '../components/BarChart';
import Panel, { Tiles } from '../components/Panel';
import TitleFace from '../components/TitleFace';
import YearPicture from '../components/YearPicture';
import { useMovies } from '../context/MovieContext';
import { languageName } from '../lib/constants';
import { longMonth, shortMonth, utcOffset } from '../lib/dates';
import { useNav } from '../lib/nav';
import { useData } from '../lib/useData';
import { bestLabel } from '../lib/yearPicture';

const titleCount = (n) => `${n} ${n === 1 ? 'title' : 'titles'}`;

function People({ people }) {
  const { openPerson } = useNav();
  return (
    <ul className="people-counts">
      {people.map(p => (
        <li key={p.person_id}>
          <button type="button" className="link-button" onClick={() => openPerson(p.person_id)}>{p.name}</button>
          <span className="muted">{p.count} {p.count === 1 ? 'film' : 'films'}</span>
        </li>
      ))}
    </ul>
  );
}

const comparison = ({ total, lastYear, year }) => {
  const difference = total - lastYear;
  return !lastYear ? '' : !difference ? `Exactly as many as in ${year - 1}.`
    : `${Math.abs(difference)} ${difference > 0 ? 'more' : 'fewer'} than in ${year - 1}.`;
};

// Everything the user watched in one calendar year
export default function YearPage({ id }) {
  const year = Number(id);
  const thisYear = new Date().getFullYear();
  const { revision } = useMovies();
  const { openPage } = useNav();
  const { data: review, error, retry } = useData(`year:${year}`, () => getYearReview(year, utcOffset()), revision);
  const { data: people, error: peopleFailed } = useData(`year-people:${year}`, () => getYearPeople(year, utcOffset()), revision);
  const [picture, setPicture] = useState(false);

  const head = (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 20 }}>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => openPage(`year/${year - 1}`)} aria-label={`Go to ${year - 1}`}>‹</button>
      <h1 className="page-title">Your {year} in Review</h1>
      <button type="button" className="btn btn-ghost btn-sm" disabled={year >= thisYear}
        onClick={() => openPage(`year/${year + 1}`)} aria-label={`Go to ${year + 1}`}>›</button>
      {review?.total > 0 && (
        // Wait for directors, actors and hours, so the picture is complete
        <button type="button" className="btn btn-primary" style={{ marginLeft: 'auto' }} disabled={!people && !peopleFailed}
          onClick={() => setPicture(true)}>Share picture</button>
      )}
    </div>
  );

  if (!review) return <div>{head}{error
    ? <div className="empty-state"><p style={{ marginBottom: 12 }}>Could not load your year.</p>
        <button type="button" onClick={retry} className="btn btn-ghost btn-sm">Try again</button></div>
    : <p className="muted">Loading...</p>}</div>;

  if (!review.total) return <div>{head}
    <div className="empty-state">Nothing here. Titles count for the year in their "Date Watched".</div></div>;

  return (
    <div>
      {head}
      <p style={{ fontSize: 16, marginBottom: 20 }}>
        You watched <strong style={{ color: 'var(--accent2)' }}>{titleCount(review.total)}</strong> in {year}. <span className="muted">{comparison(review)}</span>
      </p>
      <Tiles tiles={[
        ['Films', review.films],
        ['TV Shows', review.shows],
        ['Hours of Films', people ? people.hours : peopleFailed ? 'N/A' : '...'],
        ['Avg Rating', review.avgRating ?? 'N/A']
      ]} />

      <div className="chart-grid">
        {review.best.length > 0 && (
          <Panel wide title={review.ownOrder ? `Your Top ${review.best.length}` : 'Your Highest Rated'}>
            <div className="year-best">
              {review.best.map(m => (
                <div key={m._id} style={{ minWidth: 0 }}>
                  <TitleFace movie={m}><span className="card-tag card-score">{bestLabel(m)}</span></TitleFace>
                </div>
              ))}
            </div>
          </Panel>
        )}
        <Panel wide title="Month by Month"><ColumnChart data={review.months} label={shortMonth} fullLabel={longMonth} /></Panel>
        {review.genres.length > 0 && <Panel title="Top Genres"><RowChart data={review.genres} /></Panel>}
        {review.languages.length > 0 && <Panel title="Top Languages"><RowChart data={review.languages} label={languageName} /></Panel>}
        {people?.directors.length > 0 && <Panel title={`Top Directors of ${year} Films`}><People people={people.directors} /></Panel>}
        {people?.actors.length > 0 && <Panel title={`Top Actors of ${year} Films`}><People people={people.actors} /></Panel>}
      </div>

      {picture && <YearPicture review={review} people={people} onClose={() => setPicture(false)} />}
    </div>
  );
}
