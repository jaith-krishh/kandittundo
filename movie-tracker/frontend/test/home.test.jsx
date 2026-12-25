import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('../src/api', async (original) => ({
  ...await original(),
  getMovies: vi.fn(), getMovieIndex: vi.fn(), getMovie: vi.fn(), getHome: vi.fn(), getPerson: vi.fn(), searchPeople: vi.fn(), hideTitle: vi.fn(async () => ({})), unhideTitle: vi.fn(async () => ({})),
  addMovie: vi.fn(async (m) => ({ _id: 'new', ...m })), updateMovie: vi.fn(),
  getDetails: vi.fn(async () => ({ directors: [{ person_id: 7, name: 'Jeethu Joseph' }], cast: [] })),
  getTrailer: vi.fn(async () => ({ key: 'abc' })),
  getProviders: vi.fn(async () => ({ country: 'IN', providers: [{ provider_id: 1, provider_name: 'Hotstar', logo_path: null }] }))
}));

import * as api from '../src/api';
import { MovieProvider } from '../src/context/MovieContext';
import { NavContext } from '../src/lib/nav';
import { sortTitles } from '../src/lib/sortTitles';
import { clearData } from '../src/lib/useData';
import HomePage from '../src/pages/HomePage';
import PersonPage from '../src/pages/PersonPage';

const title = (id, name, extra = {}) => ({ movie_id: id, media_type: 'movie', title: name, genres: [], release_year: '2020', original_language: 'en', ...extra });
const nav = { openPage: vi.fn(), openPerson: vi.fn() };
const show = (page) => render(<NavContext.Provider value={nav}><MovieProvider>{page}</MovieProvider></NavContext.Provider>);
let parts;

beforeEach(() => {
  vi.clearAllMocks();
  clearData();
  api.getMovieIndex.mockResolvedValue([]);
  api.getMovies.mockResolvedValue({ movies: [], total: 0 });
  parts = {
    suggestions: { personal: true, items: [title(1, 'Drishyam', { because: 'Memories' })] },
    'new-movies': [title(2, 'English One'), title(3, 'Malayalam One', { original_language: 'ml' })],
    'new-series': [title(4, 'Fresh Show', { media_type: 'tv' })],
    'new-seasons': [title(5, 'Dark', { _id: 's', media_type: 'tv', status: 'watched', season_ratings: [], new_season: { number: 3, air_date: '2026-12-01' } })],
    'upcoming-movies': [title(6, 'Later Film', { original_language: 'ml', release_date: '2027-03-01' }), title(7, 'Sooner Film', { release_date: '2027-01-05' })],
    'upcoming-seasons': [title(8, 'Returning Show', { _id: 'r', media_type: 'tv', status: 'watched', season_ratings: [], new_season: { number: 4, air_date: '2027-02-01' } })],
    directors: [{ person_id: 9, name: 'Mani Ratnam', photo: null, known_for: ['Roja'] }]
  };
  api.getHome.mockImplementation(async (part) => { if (!parts[part]) throw new Error('down'); return parts[part]; });
});
afterEach(cleanup);

it('shows every part of the home page and filters new movies by language', async () => {
  show(<HomePage />);
  await screen.findByText(/Like Memories/);
  await screen.findByText('Season 3');
  await screen.findByText('Mani Ratnam');
  const row = within(await screen.findByRole('region', { name: 'New Movies' }));
  row.getByText('English One');
  await userEvent.click(row.getByText('Malayalam'));
  expect(row.queryByText('English One')).toBeNull();
  row.getByText('Malayalam One');
});

it('one part failing leaves the others working, and can be retried', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const { 'new-movies': movies } = parts;
  delete parts['new-movies'];
  show(<HomePage />);
  await screen.findByText('Drishyam');
  const row = within(await screen.findByRole('region', { name: 'New Movies' }));
  await row.findByText(/Could not load/);
  parts['new-movies'] = movies;
  await userEvent.click(row.getByText('Try again'));
  await row.findByText('English One');
});

it('adding a suggestion updates the small lists and marks the card', async () => {
  show(<HomePage />);
  await userEvent.click(await screen.findByText('Drishyam'));
  await screen.findByText('Jeethu Joseph');
  api.getMovies.mockResolvedValue({ movies: [{ ...title(1, 'Drishyam'), _id: 'new' }], total: 1 });
  await userEvent.click(screen.getByText('+ Add to Watchlist'));
  await screen.findByText('On Watchlist');
  await waitFor(() => expect(screen.getAllByTitle('Drishyam').length).toBeGreaterThan(0));
});

it('a film marked as watched leaves the new and suggested rows at once', async () => {
  parts.suggestions.items.push(title(2, 'English One'));
  show(<HomePage />);
  const row = within(await screen.findByRole('region', { name: 'New Movies' }));
  await userEvent.click(await row.findByText('English One'));
  await userEvent.click(await screen.findByText('Mark as Watched'));
  await userEvent.click(screen.getByText('Save'));
  await waitFor(() => expect(screen.queryByText('English One')).toBeNull());
  row.getByText('Malayalam One');
});

it('coming soon mixes films and seasons by date', async () => {
  show(<HomePage />);
  const row = within(await screen.findByRole('region', { name: 'Coming Soon' }));
  await row.findByText('Season 4');
  await row.findByText('Later Film');
  const names = () => [...document.querySelectorAll('[aria-label="Coming Soon"] .title-card-name')].map(e => e.textContent);
  expect(names()).toEqual(['Sooner Film', 'Returning Show', 'Later Film']);
  await userEvent.click(row.getByText('Malayalam'));
  expect(names()).toEqual(['Later Film']);
});

it('"not interested" removes a title everywhere and can be undone', async () => {
  parts.suggestions.items.push(title(2, 'English One'));
  show(<HomePage />);
  await waitFor(() => expect(screen.getAllByText('English One')).toHaveLength(2));
  await userEvent.click(screen.getAllByLabelText('Not interested in English One')[0]);
  expect(screen.queryByText('English One')).toBeNull();
  expect(api.hideTitle).toHaveBeenCalledWith(expect.objectContaining({ movie_id: 2 }));
  await userEvent.click(screen.getByText('Undo'));
  expect(screen.getAllByText('English One')).toHaveLength(2);
  expect(api.unhideTitle).toHaveBeenCalled();

  api.hideTitle.mockRejectedValueOnce(new Error('offline'));
  await userEvent.click(screen.getAllByLabelText('Not interested in English One')[0]);
  await screen.findByText(/Could not save that/);
  expect(screen.getAllByText('English One')).toHaveLength(2);
});

it('a film that is not saved shows its trailer and where to watch, and Esc closes it', async () => {
  show(<HomePage />);
  await userEvent.click(await screen.findByText('Drishyam'));
  await screen.findByText('Hotstar');
  expect(screen.getByText('Trailer').href).toContain('abc');
  await userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('searches directors and opens the one picked', async () => {
  api.searchPeople.mockResolvedValue([{ person_id: 42, name: 'Lijo Jose Pellissery', photo: null, known_for: ['Jallikattu'], department: 'Directing' }]);
  show(<HomePage />);
  await userEvent.selectOptions(screen.getByLabelText('Search for'), 'director');
  await userEvent.type(screen.getByPlaceholderText('Search directors...'), 'lijo');
  await userEvent.click(await screen.findByText('Lijo Jose Pellissery'));
  expect(api.searchPeople).toHaveBeenCalledWith('lijo', 'director');
  expect(nav.openPerson).toHaveBeenCalledWith(42);
});

it('opens the saved entry, not a preview, for a title already in the lists', async () => {
  const saved = { ...title(1, 'Drishyam'), _id: 'x', status: 'watchlist', remarks: '' };
  api.getMovieIndex.mockResolvedValue([saved]);
  api.getMovie.mockResolvedValue(saved);
  show(<HomePage />);
  await screen.findByText('On Watchlist');
  await userEvent.click(screen.getByText('Drishyam'));
  await screen.findByText('Remove'); // only the saved entry's card has this
});

describe('person page', () => {
  const film = (id, name, date, rating, votes, extra) => title(id, name, { release_date: date, release_year: date.slice(0, 4) || 'N/A', tmdb_rating: rating, vote_count: votes, ...extra });
  const directed = [film(1, 'Old Gem', '1990-01-01', 8.9, 500), film(2, 'Two Votes', '2020-01-01', 10, 2), film(3, 'Newest', '2024-01-01', 7, 900), film(4, 'Announced', '', null, 0)];

  it('sorts', () => {
    const order = (by) => sortTitles(directed, by).map(m => m.movie_id).join('');
    expect(order('newest')).toBe('3214');
    expect(order('oldest')).toBe('1234');
    expect(order('rating')).toBe('1324');
    expect(order('popular')).toBe('3124');
    expect(order('title')).toBe('4312');
  });

  it('starts with what the person is known for and switches between jobs', async () => {
    api.getPerson.mockResolvedValue({ person_id: 7, name: 'Basil Joseph', photo: null, department: 'Directing', biography: '',
      directed, acted: [film(9, 'Acted Film', '2022-01-01', 7, 50, { role: 'Rajesh' })] });
    show(<PersonPage personId="7" />);
    await screen.findByText('Old Gem');
    await userEvent.selectOptions(screen.getByLabelText('Sort by'), 'rating');
    expect(document.querySelector('.title-card-name').textContent).toBe('Old Gem');
    await userEvent.click(screen.getByText('Acted in'));
    await screen.findByText(/as Rajesh/);
    expect(screen.queryByText('Old Gem')).toBeNull();
  });
});
