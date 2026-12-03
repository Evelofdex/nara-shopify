const express = require('express');
const { getProducts } = require('../lib/shopify');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const products = await getProducts(8);
    res.render('pages/home', {
      title: 'Nara — Landing Page',
      products,
      error: null,
    });
  } catch (err) {
    res.render('pages/home', {
      title: 'Nara — Landing Page',
      products: [],
      error: err.message,
    });
  }
});

module.exports = router;
