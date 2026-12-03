const express = require('express');
const { getProducts } = require('../lib/shopify');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const products = await getProducts(24);
    res.render('koleksi', {
      title: 'Koleksi | Nara',
      products,
      error: null,
    });
  } catch (err) {
    res.render('koleksi', {
      title: 'Koleksi | Nara',
      products: [],
      error: err.message,
    });
  }
});

module.exports = router;
