const express = require('express');
const List = require('../models/List');
const requireAuth = require('../middleware/auth');
const { sendError } = require('../lib/http');
const { withImdbRatings } = require('../lib/imdb');

const router = express.Router();
router.use(requireAuth);

const MAX_LISTS = 100;
const MAX_ITEMS = 500;
const ITEM_FIELDS = ['media_type', 'movie_id', 'title', 'poster_url', 'release_year', 'original_language', 'genres', 'tmdb_rating'];
const LIST_FIELDS = ['name', 'description', 'isPublic'];

const pick = (body, fields) => Object.fromEntries(fields.filter(f => body?.[f] != null).map(f => [f, body[f]]));

// Enough for the overview and for the ticks in "Add to list"
const summary = ({ _id, name, description, isPublic, shareId, items, updatedAt }) => ({
  _id, name, description, isPublic, shareId, updatedAt,
  count: items.length,
  posters: items.filter(i => i.poster_url).slice(0, 4).map(i => i.poster_url),
  keys: items.map(i => `${i.media_type}:${i.movie_id}`)
});

const handle = (label, fn) => async (req, res) => {
  try {
    const result = await fn(req, res);
    if (result === null) return res.status(404).json({ error: 'List not found' });
    if (!res.headersSent) res.json(result);
  } catch (err) {
    sendError(res, err, label);
  }
};
const own = (req) => ({ _id: req.params.id, userId: req.user._id });

router.get('/', handle('get lists', async (req) =>
  (await List.find({ userId: req.user._id }).sort({ updatedAt: -1 }).lean()).map(summary)));

// Body: { name, description?, item? } — item is a first title to put in it
router.post('/', handle('create list', async (req, res) => {
  if (await List.countDocuments({ userId: req.user._id }) >= MAX_LISTS) {
    return res.status(400).json({ error: `You can have up to ${MAX_LISTS} lists` });
  }
  const list = await List.create({
    ...pick(req.body, LIST_FIELDS), userId: req.user._id,
    items: req.body.item ? [pick(req.body.item, ITEM_FIELDS)] : []
  });
  res.status(201);
  return summary(list);
}));

router.get('/:id', handle('get list', async (req) => {
  const list = await List.findOne(own(req)).lean();
  return list && { ...summary(list), items: await withImdbRatings(list.items) };
}));

router.put('/:id', handle('update list', async (req) => {
  const list = await List.findOneAndUpdate(own(req), { $set: pick(req.body, LIST_FIELDS) },
    { returnDocument: 'after', runValidators: true });
  return list && summary(list);
}));

router.delete('/:id', handle('delete list', async (req) =>
  await List.findOneAndDelete(own(req)) && { message: 'Deleted' }));

router.post('/:id/items', handle('add to list', async (req, res) => {
  const { items: [item] } = new List({ items: [pick(req.body, ITEM_FIELDS)] });
  await item.validate();
  const { media_type, movie_id } = item;
  // Checked and added in one step, so a double click can't add it twice
  const list = await List.findOneAndUpdate({
    ...own(req),
    items: { $not: { $elemMatch: { media_type, movie_id } } },
    [`items.${MAX_ITEMS - 1}`]: { $exists: false }
  }, { $push: { items: { $each: [item.toObject()], $position: 0 } } }, { returnDocument: 'after' });
  if (list) return summary(list);

  const current = await List.findOne(own(req)).lean();
  if (current && !current.items.some(i => i.media_type === media_type && i.movie_id === movie_id)) {
    return res.status(400).json({ error: `A list can hold up to ${MAX_ITEMS} titles` });
  }
  return current && summary(current); // it was in there already
}));

router.delete('/:id/items/:type/:movieId', handle('remove from list', async (req) => {
  const list = await List.findOneAndUpdate(own(req),
    { $pull: { items: { media_type: req.params.type, movie_id: req.params.movieId } } }, { returnDocument: 'after' });
  return list && summary(list);
}));

module.exports = router;
