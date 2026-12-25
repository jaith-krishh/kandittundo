// One row per season in the rating forms: { season, watched, rating, remarks }

// Keeps what the user already typed (current), then what was saved, then a blank row
export function buildSeasons(total, saved = [], current = [], watchedByDefault = false) {
  const count = Math.max(total || 0, ...saved.map(s => s.season));
  return Array.from({ length: count }, (_, i) => {
    const season = i + 1;
    const typed = current.find(s => s.season === season);
    if (typed) return typed;
    const existing = saved.find(s => s.season === season);
    return {
      season,
      watched: existing ? true : watchedByDefault,
      rating: existing?.rating ?? '',
      remarks: existing?.remarks ?? ''
    };
  });
}

const hasRating = (s) => s.rating !== '' && s.rating != null;

// What the server stores: every watched season, rated or not
export const watchedSeasons = (rows) => rows.filter(s => s.watched)
  .map(s => ({ season: s.season, rating: hasRating(s) ? Number(s.rating) : null, remarks: s.remarks || '' }));

// Average of the rated seasons, to one decimal, or null
export function averageRating(seasons = []) {
  const rated = seasons.filter(hasRating);
  if (!rated.length) return null;
  return Math.round(rated.reduce((sum, s) => sum + Number(s.rating), 0) / rated.length * 10) / 10;
}
