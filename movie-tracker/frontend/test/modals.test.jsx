import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('../src/api', async (original) => ({
  ...await original(),
  getMovies: vi.fn(), getMovieIndex: vi.fn(), addMovie: vi.fn(), updateMovie: vi.fn(), getDetails: vi.fn(),
  getTrailer: vi.fn(async () => ({ key: null })), getProviders: vi.fn(async () => ({ country: 'IN', providers: [] })),
  getRanking: vi.fn(), saveRanking: vi.fn(async () => ({}))
}));

import * as api from '../src/api';
import { MovieProvider } from '../src/context/MovieContext';
import SearchPreviewModal from '../src/components/SearchPreviewModal';
import RankingPage from '../src/pages/RankingPage';
import WatchedPage from '../src/pages/WatchedPage';
import WatchlistPage from '../src/pages/WatchlistPage';
import { toDateInput } from '../src/lib/dates';

const film = { _id: 'f1', movie_id: 1, media_type: 'movie', title: 'Premam', genres: [], status: 'watchlist' };
const show = { _id: 's1', movie_id: 2, media_type: 'tv', title: 'Dark', genres: [], status: 'watchlist', season_ratings: [], total_seasons: null };

beforeEach(() => {
  vi.clearAllMocks();
  api.getMovieIndex.mockResolvedValue([]);
  api.getDetails.mockResolvedValue({ total_seasons: 3 });
  api.updateMovie.mockImplementation(async (id, changes) => ({ ...film, _id: id, ...changes }));
  api.addMovie.mockImplementation(async (m) => ({ _id: 'new', ...m }));
});
afterEach(cleanup);

const openFromWatchlist = async (movie) => {
  api.getMovies.mockResolvedValue({ movies: [movie], total: 1 });
  render(<MovieProvider><WatchlistPage /></MovieProvider>);
  await userEvent.click(await screen.findByText('Mark Watched')); // one click, straight to the form
};

it('marks a film as watched on a chosen date and removes it from the watchlist', async () => {
  await openFromWatchlist(film);
  const date = await screen.findByLabelText(/Date Watched/);
  await userEvent.clear(date);
  await userEvent.type(date, '2021-08-15');
  await userEvent.type(screen.getByLabelText(/Rating/), '8.5');
  await userEvent.click(screen.getByText('Save'));

  await waitFor(() => expect(api.updateMovie).toHaveBeenCalled());
  const [id, sent] = api.updateMovie.mock.calls[0];
  expect(id).toBe('f1');
  expect(sent).toMatchObject({ status: 'watched', rating: 8.5 });
  expect(toDateInput(sent.date_watched)).toBe('2021-08-15');
  await screen.findByText(/Your watchlist is empty/);
});

it('shows the season form in one click, never the plain form while seasons are loading', async () => {
  let answer;
  api.getDetails.mockReturnValue(new Promise(resolve => { answer = resolve; }));
  await openFromWatchlist(show);
  await screen.findByText('Loading seasons...');
  expect(screen.queryByText('Save')).toBeNull();
  answer({ total_seasons: 3, tmdb_rating: 8.4, imdb_rating: 8.7 });
  await screen.findByText('Save Progress');
  screen.getByText('IMDb 8.7 / 10');
});

it('never shows another site\'s score as the IMDb one', async () => {
  api.getDetails.mockResolvedValue({ tmdb_rating: 7.1 });
  await openFromWatchlist({ ...film, tmdb_rating: 7.1 });
  await screen.findByText('Save');
  expect(document.body.textContent).not.toMatch(/7\.1|IMDb/);
  cleanup();
  api.getDetails.mockResolvedValue({ tmdb_rating: 7.1, imdb_rating: null });
  await openFromWatchlist(film);
  await screen.findByText('IMDb: not rated yet');
});

it('refuses a rating above 10 without calling the server', async () => {
  await openFromWatchlist(film);
  await userEvent.type(await screen.findByLabelText(/Rating/), '11');
  await userEvent.click(screen.getByText('Save'));
  await screen.findByText('Ratings must be between 0 and 10');
  expect(api.updateMovie).not.toHaveBeenCalled();
});

it('saves progress on a show, including seasons without a rating', async () => {
  await openFromWatchlist(show);
  await userEvent.click(await screen.findByLabelText('Season 1 watched'));
  await userEvent.click(screen.getByLabelText('Season 2 watched'));
  await userEvent.type(screen.getByLabelText('Season 2 rating'), '9');
  await userEvent.click(screen.getByText('Save Progress'));
  await waitFor(() => expect(api.updateMovie).toHaveBeenCalled());
  expect(api.updateMovie.mock.calls[0][1]).toEqual({
    season_ratings: [{ season: 1, rating: null, remarks: '' }, { season: 2, rating: 9, remarks: '' }],
    total_seasons: 3, watch_status: 'ongoing', date_watched: expect.any(String)
  });
});

it('marking a searched show as watched keeps the progress already saved', async () => {
  api.getMovieIndex.mockResolvedValue([{ ...show, season_ratings: [{ season: 1, rating: 6, remarks: 'slow' }] }]);
  const onClose = vi.fn();
  const Late = () => <SearchPreviewModal movie={{ ...show, _id: undefined, season_ratings: undefined }} onClose={onClose} onAdded={() => {}} />;
  const { rerender } = render(<MovieProvider><span /></MovieProvider>);
  await waitFor(() => expect(api.getMovieIndex).toHaveBeenCalled());
  rerender(<MovieProvider><Late /></MovieProvider>);
  await userEvent.click(await screen.findByText('Mark as Watched'));
  await screen.findByLabelText('Season 3 watched');
  await userEvent.click(screen.getByText('Save'));
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(api.addMovie).not.toHaveBeenCalled();
  const [id, sent] = api.updateMovie.mock.calls[0];
  expect(id).toBe('s1');
  expect(sent.season_ratings[0]).toEqual({ season: 1, rating: 6, remarks: 'slow' });
  expect(sent.rating).toBe(6);
});

it('reorders the ranking of a year and saves once; a new year starts fresh', async () => {
  const year = new Date().getFullYear();
  api.getRanking.mockResolvedValue([
    { _id: 'a', title: 'Alpha', year: year - 1, rank: 1, rating: 5 }, { _id: 'b', title: 'Beta', year: year - 1, rank: 2, rating: 9 },
    { _id: 'c', title: 'Gamma', year: year - 1, rank: null }, { _id: 'd', title: 'Delta', year: 0, rank: 1 }
  ]);
  render(<RankingPage />);
  await screen.findByText(/your ranking starts fresh/);
  await userEvent.click(screen.getByLabelText(`Go to ${year - 1}`));
  await userEvent.click(screen.getByLabelText('Move Beta up'));
  await userEvent.click(screen.getByText('Add'));
  // Leaving the year right away must not lose the change
  await userEvent.click(screen.getByLabelText('Go to No date'));
  await screen.findByText('Delta');
  expect(screen.queryByText('Beta')).toBeNull();
  await waitFor(() => expect(api.saveRanking).toHaveBeenCalled(), { timeout: 2000 });
  expect(api.saveRanking).toHaveBeenCalledTimes(1);
  expect(api.saveRanking).toHaveBeenCalledWith(year - 1, ['b', 'a', 'c'], expect.any(String));
});

it('an ongoing show stays in Watched while saving progress, and after finishing it', async () => {
  let saved = { ...show, watch_status: 'ongoing', season_ratings: [{ season: 1, rating: 8 }] };
  api.getMovieIndex.mockResolvedValue([saved]);
  api.getMovies.mockResolvedValue({ movies: [saved], total: 1 });
  api.updateMovie.mockImplementation(async (id, changes) => (saved = { ...saved, ...changes }));
  render(<MovieProvider><WatchedPage /></MovieProvider>);
  await screen.findByText('Ongoing (1)');
  for (const button of ['Save Progress', 'Completed']) {
    await userEvent.click(await screen.findByText('Continue'));
    await userEvent.click(await screen.findByText(button));
    await waitFor(() => expect(screen.queryByText(button)).toBeNull());
    screen.getByText('Dark');
  }
  expect(saved.status).toBe('watched');
  expect(screen.queryByText('Continue')).toBeNull();
});

it('filters and sorts the watchlist', async () => {
  api.getMovieIndex.mockResolvedValue([{ ...film, original_language: 'ml' }, { ...show, original_language: 'de' }]);
  api.getMovies.mockResolvedValue({ movies: [film], total: 1 });
  render(<MovieProvider><WatchlistPage /></MovieProvider>);
  await screen.findByRole('option', { name: 'Malayalam' });
  expect([...screen.getByLabelText('Language').options].map(o => o.text)).toEqual(['All languages', 'German', 'Malayalam']);
  await userEvent.selectOptions(screen.getByLabelText('Language'), 'ml');
  await userEvent.selectOptions(screen.getByLabelText('Sort by'), 'title:asc');
  await userEvent.click(screen.getByText('Genres'));
  await userEvent.click(screen.getByText('Drama'));
  await waitFor(() => expect(api.getMovies).toHaveBeenLastCalledWith(
    { status: 'watchlist', sortBy: 'title', sortOrder: 'asc', language: 'ml', genre: ['Drama'] }));
  await userEvent.click(screen.getByText('Clear'));
  await waitFor(() => expect(api.getMovies).toHaveBeenLastCalledWith({ status: 'watchlist', sortBy: 'title', sortOrder: 'asc' }));
});
