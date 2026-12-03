const express = require('express');
const { getProductByHandle } = require('../lib/shopify');

const router = express.Router();

router.get('/', (req, res) => {
  res.redirect('/koleksi');
});

router.get('/:handle', async (req, res) => {
  try {
    const product = await getProductByHandle(req.params.handle);
    if (!product) {
      return res.status(404).render('produk', {
        title: 'Produk Tidak Ditemukan | Nara',
        product: null,
        error: 'Produk tidak ditemukan.',
      });
    }
    res.render('produk', {
      title: `${product.title} | Nara`,
      product,
      error: null,
    });
  } catch (err) {
    res.render('produk', {
      title: 'Detail Produk | Nara',
      product: null,
      error: err.message,
    });
  }
});

module.exports = router;
