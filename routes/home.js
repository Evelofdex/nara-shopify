const express = require('express');
const { getCollectionsWithProducts } = require('../lib/shopify');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const collections = await getCollectionsWithProducts(12, 24);
    res.render('pages/home', {
      title: 'Nara — Landing Page',
      collections,
      error: null,
    });
  } catch (err) {
    res.render('pages/home', {
      title: 'Nara — Landing Page',
      collections: [],
      error: err.message,
    });
  }
});

module.exports = router;
