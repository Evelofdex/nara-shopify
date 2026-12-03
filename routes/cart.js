const express = require('express');
const { createCheckoutCart } = require('../lib/shopify');

const router = express.Router();

router.get('/', (req, res) => {
  res.render('pages/cart', {
    title: 'Keranjang | Nara',
  });
});

router.post('/checkout', async (req, res) => {
  try {
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    const lines = items
      .filter((item) => item?.variantId && Number(item.qty) > 0)
      .map((item) => ({
        merchandiseId: String(item.variantId),
        quantity: Math.floor(Number(item.qty)),
      }));

    if (lines.length === 0) {
      return res.status(400).json({ error: 'Keranjang kosong atau varian tidak valid.' });
    }

    const cart = await createCheckoutCart(lines);
    res.json({ checkoutUrl: cart.checkoutUrl });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
