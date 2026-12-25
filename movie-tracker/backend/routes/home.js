const express = require('express');
const Hidden = require('../models/Hidden');
const requireAuth = require('../middleware/auth');
const DIRECTORS = require('../lib/directors');
const home = require('../lib/home');
const { str, sendError } = require('../lib/http');
const { withImdbRatings } = require('../lib/imdb');
const { perUser } = require('../lib/limits');

const router = express.Router();
router.use(requireAuth);
router.use(perUser(300, 'Too many requests, please try again in a few minutes'));

// Each part of the Home page loads on its own, so a slow one doesn't hold up the others
const send = (label, load) => async (req, res) => {
  try {
    res.json(await load(req));
  } catch (err) {
    sendError(res, err, label);
  }
};

const rated = async (titles) => withImdbRatings(await titles, { lookUp: true });

router.get('/suggestions', send('suggestions', async (req) => {
  const { personal, items } = await home.getSuggestions(req.user._id);
  return { personal, items: await rated(items) };
}));
router.get('/new-movies', send('new movies', req => rated(home.getNewMovies(req.user._id))));
router.get('/new-series', send('new series', req => rated(home.getNewSeries(req.user._id))));
router.get('/new-seasons', send('new seasons', req => rated(home.getNewSeasons(req.user._id))));
// Not out yet, so there is nothing to look up
router.get('/upcoming-movies', send('upcoming movies', req => home.getUpcomingMovies(req.user._id)));
router.get('/upcoming-seasons', send('upcoming seasons', req => home.getUpcomingSeasons(req.user._id)));

// "Not interested". Body: { media_type, movie_id }
router.post('/hidden', send('hide title', async (req) => {
  const title = new Hidden({ media_type: req.body.media_type, movie_id: req.body.movie_id, userId: req.user._id });
  await title.validate();
  const { userId, media_type, movie_id } = title;
  await Hidden.updateOne({ userId, media_type, movie_id }, {}, { upsert: true }); // hiding twice is fine
  return { hidden: true };
}));
router.delete('/hidden/:type/:id', send('unhide title', async (req) => {
  await Hidden.deleteOne({ userId: req.user._id, media_type: req.params.type, movie_id: req.params.id });
  return { hidden: false };
}));

// GET /api/home/directors?lang=ml — without lang: directors of the user's own films
router.get('/directors', send('directors', req => {
  const lang = str(req.query.lang);
  return home.getDirectors(req.user._id, Object.hasOwn(DIRECTORS, lang) ? lang : null);
}));

module.exports = router;
