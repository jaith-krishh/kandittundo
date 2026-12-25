import { describe, expect, it } from 'vitest';
import { parseCSV, toCSV } from '../src/lib/csv';
import { fromDateInput, toDateInput, today, utcOffset } from '../src/lib/dates';
import { orderByRating, placeAt, rankedOf, removeRank } from '../src/lib/ranking';
import { averageRating, buildSeasons, watchedSeasons } from '../src/lib/seasons';

describe('CSV', () => {
  it('reads a Letterboxd export, turning stars into a rating out of 10', () => {
    const rows = parseCSV('Date,Name,Year,Letterboxd URI,Rating\r\n2024-05-01,"Crouching Tiger, Hidden Dragon",2000,x,4.5\r\n');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ title: 'Crouching Tiger, Hidden Dragon', year: '2000', rating: 9 });
    expect(toDateInput(rows[0].date)).toBe('2024-05-01');
  });

  it('can import what it exported', () => {
    const movie = { title: 'He said "hi", twice', release_year: '2020', media_type: 'movie', rating: 8.5,
      date_watched: fromDateInput('2023-12-31'), genres: ['Drama', 'War'], rewatch_value: 'Yes', remarks: 'line\nbreak' };
    const [row] = parseCSV(toCSV([movie]));
    expect(row).toMatchObject({ title: movie.title, year: '2020', rating: 8.5 });
    expect(toDateInput(row.date)).toBe('2023-12-31');
  });

  it('defuses text that a spreadsheet would run as a formula', () => {
    expect(toCSV([{ title: '=HYPERLINK("http://evil")' }])).toContain(`"'=HYPERLINK`);
  });
});

describe('dates', () => {
  it('keeps the calendar day the user picked', () => {
    expect(toDateInput(fromDateInput('2024-02-29'))).toBe('2024-02-29');
    expect(toDateInput(fromDateInput(today()))).toBe(today());
    expect(fromDateInput('')).toBeNull();
    expect(toDateInput(null)).toBe('');
  });
  it('formats the UTC offset', () => {
    expect(utcOffset({ getTimezoneOffset: () => -330 })).toBe('+05:30');
    expect(utcOffset({ getTimezoneOffset: () => 210 })).toBe('-03:30');
  });
});

describe('ranking', () => {
  const movies = [{ _id: 'a', rank: 1 }, { _id: 'b', rank: 2 }, { _id: 'c', rank: 3 }, { _id: 'd', rank: null, rating: 9 }];
  const order = (list) => rankedOf(list).map(m => m._id + m.rank).join(' ');
  it('moves, inserts and removes titles, always numbering 1, 2, 3...', () => {
    expect(order(placeAt(movies, 'a', 3))).toBe('b1 c2 a3');
    expect(order(placeAt(movies, 'c', 1))).toBe('c1 a2 b3');
    expect(order(placeAt(movies, 'd', 2))).toBe('a1 d2 b3 c4');
    expect(order(placeAt(movies, 'a', 99))).toBe('b1 c2 a3');
    expect(order(placeAt(movies, 'c', -5))).toBe('c1 a2 b3');
    expect(order(removeRank(movies, 'a'))).toBe('b1 c2');
  });
  it('starts from ratings', () => {
    expect(order(orderByRating([{ _id: 'x', rating: 5 }, { _id: 'y', rating: 8 }, { _id: 'z', rating: null }]))).toBe('y1 x2');
  });
});

describe('seasons', () => {
  it('keeps watched seasons that have no rating', () => {
    const rows = buildSeasons(3, [{ season: 1, rating: null }, { season: 2, rating: 7 }]);
    expect(watchedSeasons(rows)).toEqual([{ season: 1, rating: null, remarks: '' }, { season: 2, rating: 7, remarks: '' }]);
    expect(averageRating(watchedSeasons(rows))).toBe(7);
  });
  it('keeps what was typed when the season count arrives late', () => {
    const typed = [{ season: 1, watched: true, rating: '9', remarks: 'great' }];
    expect(buildSeasons(2, [], typed)).toEqual([typed[0], { season: 2, watched: false, rating: '', remarks: '' }]);
  });
  it('never drops a saved season TMDB no longer lists', () => {
    expect(buildSeasons(1, [{ season: 4, rating: 6 }])).toHaveLength(4);
  });
});
