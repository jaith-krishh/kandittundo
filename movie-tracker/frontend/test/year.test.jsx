import { expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

vi.mock('../src/api', async (original) => ({
  ...await original(), getMovieIndex: vi.fn(async () => []), getYearReview: vi.fn(), getYearPeople: vi.fn()
}));

import * as api from '../src/api';
import { MovieProvider } from '../src/context/MovieContext';
import YearPage from '../src/pages/YearPage';

const film = { movie_id: 1, media_type: 'movie', title: 'Drishyam', genres: [], release_year: '2013' };

it('shows the year even when directors and actors could not be loaded', async () => {
  api.getYearReview.mockResolvedValue({ year: 2026, total: 3, films: 2, shows: 1, lastYear: 5, avgRating: '7.5',
    best: [{ ...film, _id: 'x', rating: 9 }], months: [{ name: '2026-01', count: 3 }], genres: [{ name: 'Drama', count: 3 }], languages: [{ name: 'ml', count: 3 }] });
  api.getYearPeople.mockRejectedValue(new Error('down'));
  vi.spyOn(console, 'error').mockImplementation(() => {});
  render(<MovieProvider><YearPage id="2026" /></MovieProvider>);
  await screen.findByText('2 fewer than in 2025.');
  await screen.findByText('Malayalam');
  await waitFor(() => expect(screen.getByText('Share picture').disabled).toBe(false));
});
