const express = require('express');
const requireAuth = require('../middleware/auth');
const DIRECTORS = require('../lib/directors');
const home = require('../lib/home');
const { str, sendError } = require('../lib/http');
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

router.get('/suggestions', send('suggestions', req => home.getSuggestions(req.user._id)));
router.get('/new-movies', send('new movies', req => home.getNewMovies(req.user._id)));
router.get('/new-series', send('new series', req => home.getNewSeries(req.user._id)));
router.get('/new-seasons', send('new seasons', req => home.getNewSeasons(req.user._id)));

// GET /api/home/directors?lang=ml — without lang: directors of the user's own films
router.get('/directors', send('directors', req => {
  const lang = str(req.query.lang);
  return home.getDirectors(req.user._id, Object.hasOwn(DIRECTORS, lang) ? lang : null);
}));

module.exports = router;
