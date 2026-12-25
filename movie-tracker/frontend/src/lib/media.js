// TMDB ids are only unique per media type (movie 1399 and TV show 1399 are different titles),
// so always identify a title by both
export const mediaKey = (m) => `${m.media_type || 'movie'}:${m.movie_id}`;

// Posters are stored as 500px wide images; lists only need a thumbnail
export const thumbnail = (url) => url?.replace('/t/p/w500/', '/t/p/w92/');
