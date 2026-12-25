// Dates in <input type="date"> are "YYYY-MM-DD" in the user's own time zone; the server stores full timestamps

const pad = (n) => String(n).padStart(2, '0');

export const toDateInput = (value) => {
  const d = value ? new Date(value) : null;
  return d && !isNaN(d) ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` : '';
};

export const today = () => toDateInput(new Date());

// Today keeps the exact time, so titles watched the same day stay in order.
// Other days use noon, which stays on the same calendar day in nearby time zones.
export function fromDateInput(value) {
  if (!value) return null;
  if (value === today()) return new Date().toISOString();
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d, 12).toISOString();
}

// The user's UTC offset as "+05:30"
export function utcOffset(date = new Date()) {
  const minutes = -date.getTimezoneOffset();
  const abs = Math.abs(minutes);
  return `${minutes < 0 ? '-' : '+'}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

// "2026-12" → "Dec" or "December 2026"
const month = (key, options) => {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', options);
};
export const shortMonth = (key) => month(key, { month: 'short' });
export const longMonth = (key) => month(key, { month: 'long', year: 'numeric' });

export const formatDate = (value) => value ? new Date(value).toLocaleDateString() : '';
