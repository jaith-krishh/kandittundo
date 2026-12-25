import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('../src/api', async (original) => ({
  ...await original(),
  getMovieIndex: vi.fn(async () => []), getLists: vi.fn(), getList: vi.fn(), createList: vi.fn(), updateList: vi.fn(), deleteList: vi.fn(async () => ({})),
  addToList: vi.fn(async () => ({})), removeFromList: vi.fn(async () => ({})), getYearReview: vi.fn(), getYearPeople: vi.fn()
}));

import * as api from '../src/api';
import AddToList from '../src/components/AddToList';
import { MovieProvider } from '../src/context/MovieContext';
import { NavContext } from '../src/lib/nav';
import { clearData } from '../src/lib/useData';
import ListPage from '../src/pages/ListPage';
import YearPage from '../src/pages/YearPage';

const film = { movie_id: 1, media_type: 'movie', title: 'Drishyam', genres: [], release_year: '2013' };
const nav = { openPage: vi.fn(), openPerson: vi.fn() };
const show = (page) => render(<NavContext.Provider value={nav}><MovieProvider>{page}</MovieProvider></NavContext.Provider>);
const summary = (_id, name, keys = []) => ({ _id, name, keys, count: keys.length, posters: [], isPublic: false, shareId: 'abc' });

beforeEach(() => { vi.clearAllMocks(); clearData(); });
afterEach(cleanup);

it('puts a film in a list with a tick, and unticks it when that fails', async () => {
  api.getLists.mockResolvedValue([summary('a', 'Thrillers'), summary('b', 'Family', ['movie:1'])]);
  show(<AddToList movie={film} />);
  await userEvent.click(screen.getByText('Add to list'));
  const thrillers = await screen.findByLabelText(/Thrillers/);
  expect(screen.getByLabelText(/Family/).checked).toBe(true);
  await userEvent.click(thrillers);
  expect(api.addToList).toHaveBeenCalledWith('a', film);
  expect(thrillers.checked).toBe(true);

  api.removeFromList.mockRejectedValue({ response: { data: { error: 'Nope' } } });
  await userEvent.click(screen.getByLabelText(/Family/));
  await screen.findByText('Nope');
  expect(screen.getByLabelText(/Family/).checked).toBe(true);
});

it('shares a list, and removes titles and the list itself', async () => {
  let list = { ...summary('a', 'Thrillers', ['movie:1']), items: [film] };
  api.getList.mockImplementation(async () => list);
  api.updateList.mockImplementation(async (id, body) => { list = { ...list, ...body }; });
  api.removeFromList.mockImplementation(async () => { list = { ...list, items: [] }; });
  vi.stubGlobal('confirm', () => true);
  show(<ListPage id="a" />);
  await userEvent.click(await screen.findByText('Share'));
  expect((await screen.findByLabelText('Link to this list')).value).toMatch(/\/list\/abc$/);
  await userEvent.click(screen.getByLabelText('Remove Drishyam from this list'));
  await screen.findByText(/This list is empty/);
  await userEvent.click(screen.getByText('Delete'));
  await waitFor(() => expect(nav.openPage).toHaveBeenCalledWith('lists'));
  vi.unstubAllGlobals();
});

it('shows the year even when directors and actors could not be loaded', async () => {
  api.getYearReview.mockResolvedValue({ year: 2026, total: 3, films: 2, shows: 1, lastYear: 5, avgRating: '7.5',
    best: [{ ...film, _id: 'x', rating: 9 }], months: [{ name: '2026-01', count: 3 }], genres: [{ name: 'Drama', count: 3 }], languages: [{ name: 'ml', count: 3 }] });
  api.getYearPeople.mockRejectedValue(new Error('down'));
  vi.spyOn(console, 'error').mockImplementation(() => {});
  show(<YearPage id="2026" />);
  await screen.findByText('2 fewer than in 2025.');
  await screen.findByText('Malayalam');
  await waitFor(() => expect(screen.getByText('Share picture').disabled).toBe(false));
});
