import axios from 'axios';

const BASE = import.meta.env.VITE_API_URL || '/api';

const API = axios.create({
  baseURL: BASE,
  timeout: 10000,
  withCredentials: true,
  paramsSerializer: { indexes: null } // genre=A&genre=B
});

// Login is a full-page redirect, so it needs the same base URL as the API calls
export const GOOGLE_LOGIN_URL = `${BASE}/auth/google`;

// The API returns picture paths relative to itself
export const avatarUrl = (path) => path ? BASE + path : null;

// Pull the server's error message out of a failed request
export const errorMessage = (err, fallback = 'Something went wrong. Please try again.') =>
  err?.response?.data?.error || fallback;

const data = (request) => request.then(r => r.data);

export const getMe = () => data(API.get('/auth/me'));
export const logoutUser = () => data(API.post('/auth/logout'));
export const setupProfile = (body) => data(API.post('/auth/setup', body));
export const updateProfile = (body) => data(API.post('/auth/profile', body));
export const deleteAccount = () => data(API.delete('/auth/account'));
export const checkUsername = (username) => data(API.get(`/auth/check-username/${encodeURIComponent(username)}`));
export const getPublicProfile = (username) => data(API.get(`/public/user/${encodeURIComponent(username)}`));

export const searchTMDB = (q, lang = '') => data(API.get('/tmdb/search', { params: { q, ...(lang && { lang }) } }));
export const getTrailer = (id, type = 'movie') => data(API.get(`/tmdb/trailer/${type}/${id}`));
export const getDetails = (id, type = 'movie') => data(API.get(`/tmdb/details/${type}/${id}`));
export const searchPeople = (q, role) => data(API.get('/tmdb/people', { params: { q, role } }));
export const getPerson = (id) => data(API.get(`/tmdb/person/${id}`));
export const getProviders = (id, type = 'movie') => data(API.get(`/tmdb/providers/${type}/${id}`));

// One page of the list: { movies, total }
export const getMovies = (params) => data(API.get('/movies', { params }));
export const getMovie = (id) => data(API.get(`/movies/${id}`));
export const getMovieIndex = () => data(API.get('/movies/index'));
export const addMovie = (body) => data(API.post('/movies', body));
export const addMoviesBulk = (movies) => data(API.post('/movies/bulk', { movies }, { timeout: 60000 }));
export const updateMovie = (id, body) => data(API.put(`/movies/${id}`, body));
export const deleteMovie = (id) => data(API.delete(`/movies/${id}`));
export const getRanking = () => data(API.get('/movies/ranking'));
export const saveRanking = (ids) => data(API.put('/movies/ranking', { ids }));
export const getStats = (tz) => data(API.get('/movies/stats/summary', { params: { tz } }));
export const getYearReview = (year, tz) => data(API.get(`/movies/year/${year}`, { params: { tz } }));
export const getYearPeople = (year, tz) => data(API.get(`/movies/year/${year}/people`, { params: { tz }, timeout: 60000 }));

export const getLists = () => data(API.get('/lists'));
export const getList = (id) => data(API.get(`/lists/${id}`));
export const createList = (body) => data(API.post('/lists', body));
export const updateList = (id, body) => data(API.put(`/lists/${id}`, body));
export const deleteList = (id) => data(API.delete(`/lists/${id}`));
export const addToList = (id, movie) => data(API.post(`/lists/${id}/items`, movie));
export const removeFromList = (id, { media_type, movie_id }) => data(API.delete(`/lists/${id}/items/${media_type}/${movie_id}`));
export const getPublicList = (shareId) => data(API.get(`/public/list/${encodeURIComponent(shareId)}`));

export const lookupImport = (items) => data(API.post('/import/lookup', { items }, { timeout: 60000 }));
// "Not interested", and taking it back
export const hideTitle = ({ media_type, movie_id }) => data(API.post('/home/hidden', { media_type, movie_id }));
export const unhideTitle = ({ media_type, movie_id }) => data(API.delete(`/home/hidden/${media_type}/${movie_id}`));
// One part of the Home page: suggestions, new-movies, new-series, new-seasons, upcoming-... or directors
export const getHome = (part, params) => data(API.get(`/home/${part}`, { params, timeout: 30000 }));
export const getRandomMovie = (params) => data(API.get('/random', { params }));

const EXPORT_PAGE = 200;

// Every title matching the filters, fetched page by page
export async function getAllMovies(params) {
  const all = [];
  for (;;) {
    const { movies, total } = await getMovies({ ...params, limit: EXPORT_PAGE, offset: all.length });
    all.push(...movies);
    if (!movies.length || all.length >= total) return all;
  }
}
