import { useCallback, useState } from 'react';
import { fromDateInput, toDateInput, today } from './dates';
import { averageRating, buildSeasons, watchedSeasons } from './seasons';

const isValidRating = (val) => val === '' || val == null || (Number(val) >= 0 && Number(val) <= 10);

// State behind every "rate this" form, for films and shows, new and existing entries
export function useRatingForm(movie, { allSeasonsWatched = false } = {}) {
  const saved = movie.season_ratings || [];
  const isTV = movie.media_type === 'tv';
  const isWatched = movie.status === 'watched';

  const [initialDate] = useState(() => isWatched ? toDateInput(movie.date_watched) : today());
  const [fields, setFields] = useState(() => ({
    // Blank means "average of the seasons", so later season changes keep updating it
    rating: movie.rating == null || movie.rating === averageRating(saved) ? '' : String(movie.rating),
    remarks: movie.remarks || '',
    rewatch: movie.rewatch_value || '',
    date: initialDate
  }));
  const [seasons, setSeasons] = useState(() => isTV && movie.total_seasons
    ? buildSeasons(movie.total_seasons, saved, [], allSeasonsWatched) : []);

  const setField = (name, value) => setFields(prev => ({ ...prev, [name]: value }));
  const updateSeason = (season, changes) =>
    setSeasons(prev => prev.map(s => s.season === season ? { ...s, ...changes } : s));

  // TMDB answers after the form opens (and shows gain seasons); keep whatever was typed meanwhile
  const setTotalSeasons = useCallback((total) =>
    setSeasons(prev => buildSeasons(total, movie.season_ratings, prev, allSeasonsWatched)),
  [movie.season_ratings, allSeasonsWatched]);

  const watched = watchedSeasons(seasons);
  const average = averageRating(watched);

  const error = !isValidRating(fields.rating) || watched.some(s => !isValidRating(s.rating))
    ? 'Ratings must be between 0 and 10'
    : fields.date > today() ? "The date watched can't be in the future" : '';

  const seasonPayload = () => isTV && seasons.length
    ? { season_ratings: watched, total_seasons: seasons.length } : {};

  const payload = () => ({
    rating: fields.rating !== '' ? Number(fields.rating) : average,
    remarks: fields.remarks,
    rewatch_value: fields.rewatch || null,
    // An untouched date keeps its exact time
    ...((!isWatched || fields.date !== initialDate) && { date_watched: fromDateInput(fields.date) }),
    ...seasonPayload()
  });

  return { fields, setField, seasons, updateSeason, setTotalSeasons, average, error, payload, seasonPayload };
}
