// Corrections to the Year in Review, for titles added in a year they weren't really watched in.
// They apply to everyone. Remove a line to count it normally again.

// Films dated in these months are left out, because many older ones were added at once
const SKIPPED_MONTHS = ['2026-03'];

const none = () => [];
const without = (...skipped) => (seasons) => seasons.filter(s => !skipped.includes(s));
const last = (count) => (seasons) => [...seasons].sort((a, b) => a - b).slice(-count);

// Which of the watched seasons count towards the hours, by year and TMDB show id
const COUNTED_SEASONS = {
  2026: {
    100088: without(1), // The Last of Us
    70523: none, // Dark
    1403: none, // Agents of S.H.I.E.L.D.
    4607: without(1, 2, 3), // Lost
    48866: without(1, 2, 3), // The 100
    62286: none, // Fear the Walking Dead
    1405: none, // Dexter
    93405: last(1), // Squid Game
    124411: last(1), // Aspirants
    75006: last(1), // The Umbrella Academy
    93352: last(1), // The Family Man
    1402: last(3) // The Walking Dead
  }
};

const countedSeasons = (showId, seasons, year) => COUNTED_SEASONS[year]?.[showId]?.(seasons) ?? seasons;

// Whether a title counts as watched in that year. A show without a single counted season doesn't.
const isCounted = (m, year, month) => m.media_type === 'tv'
  ? COUNTED_SEASONS[year]?.[m.movie_id] !== none
  : !SKIPPED_MONTHS.includes(month);

module.exports = { countedSeasons, isCounted };
