export const SORTS = [
  ['newest', 'Newest first'],
  ['oldest', 'Oldest first'],
  ['rating', 'Highest rated'],
  ['popular', 'Most popular'],
  ['title', 'Title A–Z']
];

// A 10 from two voters says nothing, so such titles come after the properly rated ones
const MIN_VOTES = 5;
const score = (m) => m.vote_count >= MIN_VOTES ? m.tmdb_rating || 0 : (m.tmdb_rating || 0) / 100;
const byTitle = (a, b) => a.title.localeCompare(b.title);
// Titles without a date (announced, or unknown) always go last
const byDate = (direction) => (a, b) =>
  !a.release_date - !b.release_date || direction * a.release_date.localeCompare(b.release_date) || byTitle(a, b);

const COMPARE = {
  newest: byDate(-1),
  oldest: byDate(1),
  rating: (a, b) => score(b) - score(a) || byTitle(a, b),
  popular: (a, b) => b.vote_count - a.vote_count || byTitle(a, b),
  title: byTitle
};

export const sortTitles = (titles, by) => [...titles].sort(COMPARE[by]);
