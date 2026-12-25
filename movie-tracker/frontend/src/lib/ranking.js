// Titles in the user's own order, best first
export const rankedOf = (movies) => movies.filter(m => m.rank != null).sort((a, b) => a.rank - b.rank);
export const unrankedOf = (movies) => movies.filter(m => m.rank == null);

// Puts a title at a 1-based position (moving it if it is already ranked) and renumbers the rest
export function placeAt(movies, id, position) {
  const moved = movies.find(m => m._id === id);
  const order = rankedOf(movies).filter(m => m._id !== id);
  const index = Math.min(Math.max(Math.round(position), 1), order.length + 1) - 1;
  order.splice(index, 0, moved);
  return applyOrder(movies, order.map(m => m._id));
}

export const removeRank = (movies, id) =>
  applyOrder(movies, rankedOf(movies).filter(m => m._id !== id).map(m => m._id));

// Rated titles in rating order, as a starting point
export const orderByRating = (movies) =>
  applyOrder(movies, movies.filter(m => m.rating != null).sort((a, b) => b.rating - a.rating).map(m => m._id));

function applyOrder(movies, ids) {
  const ranks = new Map(ids.map((id, i) => [id, i + 1]));
  return movies.map(m => ({ ...m, rank: ranks.get(m._id) ?? null }));
}
