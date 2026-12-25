import { fromDateInput, toDateInput } from './dates';

// Minimal RFC 4180 CSV parser: handles quoted fields containing commas, "" quotes and newlines
function parseCSVRows(text) {
  const rows = [];
  let row = [], field = '', inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') inQuotes = false;
      else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows.map(r => r.map(f => f.trim())).filter(r => r.some(Boolean));
}

// Header names used by Letterboxd, IMDb and hand-made CSVs, most specific first
const TITLE_COLS = ['name', 'title', 'film', 'movie'];
const YEAR_COLS = ['year', 'release year'];
const RATING_COLS = ['rating', 'your rating', 'my rating', 'myrating', 'score'];
const DATE_COLS = ['watched date', 'date watched', 'date rated', 'date'];

// Plain dates ("2024-05-01") mean that day where the user is, not midnight UTC
function parseDate(text) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(text || '')) return fromDateInput(text);
  const date = text ? new Date(text) : null;
  return date && !isNaN(date) ? date.toISOString() : null;
}

export function parseCSV(text) {
  const rows = parseCSVRows(text.replace(/^\uFEFF/, ''));
  if (rows.length === 0) return [];
  const header = rows[0].map(c => c.toLowerCase());
  const hasHeader = header.some(c => TITLE_COLS.includes(c) || RATING_COLS.includes(c));
  const col = (names) => {
    if (!hasHeader) return -1;
    for (const name of names) {
      const idx = header.indexOf(name);
      if (idx >= 0) return idx;
    }
    return -1;
  };
  const titleCol = Math.max(col(TITLE_COLS), 0);
  const yearCol = col(YEAR_COLS);
  const ratingCol = col(RATING_COLS);
  const dateCol = col(DATE_COLS);

  const parsed = (hasHeader ? rows.slice(1) : rows).map(parts => {
    const title = parts[titleCol];
    if (!title) return null;
    const year = /^\d{4}$/.test(parts[yearCol] || '') ? parts[yearCol] : null;
    const rawRating = ratingCol >= 0 ? parseFloat(parts[ratingCol]) : NaN;
    return {
      title, year,
      rawRating: Number.isFinite(rawRating) ? rawRating : null,
      date: dateCol >= 0 ? parseDate(parts[dateCol]) : null
    };
  }).filter(Boolean);

  // Decide the rating scale for the whole file: Letterboxd uses 0.5-5 stars, IMDb uses 1-10
  const ratings = parsed.map(p => p.rawRating).filter(r => r != null);
  const fivePointScale = ratings.length > 0 && Math.max(...ratings) <= 5;
  return parsed.map(({ rawRating, ...p }) => ({
    ...p,
    rating: rawRating == null ? null
      : Math.min(Math.max(fivePointScale ? Math.round(rawRating * 20) / 10 : rawRating, 0), 10)
  }));
}

function escapeCSV(value) {
  if (value == null) return '';
  let text = String(value);
  // Stop spreadsheet apps from running text that starts like a formula
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const EXPORT_COLUMNS = {
  'Title': m => m.title,
  'Year': m => m.release_year,
  'Media Type': m => m.media_type,
  'Rating': m => m.rating,
  'Date Watched': m => toDateInput(m.date_watched), // unambiguous, so the file can be imported again
  'Genres': m => (m.genres || []).join(', '),
  'Rewatch': m => m.rewatch_value,
  'Review': m => m.remarks
};

export const toCSV = (movies) => [
  Object.keys(EXPORT_COLUMNS),
  ...movies.map(m => Object.values(EXPORT_COLUMNS).map(get => get(m)))
].map(row => row.map(escapeCSV).join(',')).join('\n');
