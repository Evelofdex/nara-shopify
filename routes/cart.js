const express = require('express');
const {
  createCart,
  getCart,
  addCartLines,
  updateCartLines,
  removeCartLines,
} = require('../lib/shopify');

const router = express.Router();

router.get('/', (req, res) => {
  res.render('pages/cart', {
    title: 'Keranjang | Nara',
  });
});

router.get('/api', async (req, res) => {
  try {
    const cartId = req.query.cartId;
    if (!cartId) {
      return res.json({ cart: null });
    }
    const cart = await getCart(String(cartId));
    res.json({ cart });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/api/add', async (req, res) => {
  try {
    const { cartId, variantId, quantity = 1 } = req.body || {};
    if (!variantId) {
      return res.status(400).json({ error: 'variantId wajib diisi.' });
    }
    const qty = Math.max(1, Math.floor(Number(quantity) || 1));
    const lines = [{ merchandiseId: String(variantId), quantity: qty }];

    let cart = null;
    if (cartId) {
      try {
        cart = await addCartLines(String(cartId), lines);
      } catch {
        // Fallback create new cart if previous cartId expired
        cart = null;
      }
    }
    if (!cart) {
      cart = await createCart(lines);
    }

    res.json({ cart });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/api/update', async (req, res) => {
  try {
    const { cartId, lineId, quantity } = req.body || {};
    if (!cartId || !lineId) {
      return res.status(400).json({ error: 'cartId dan lineId wajib diisi.' });
    }
    const qty = Math.floor(Number(quantity) || 0);
    const cart =
      qty <= 0
        ? await removeCartLines(String(cartId), [String(lineId)])
        : await updateCartLines(String(cartId), [{ id: String(lineId), quantity: qty }]);

    res.json({ cart });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/api/remove', async (req, res) => {
  try {
    const { cartId, lineId } = req.body || {};
    if (!cartId || !lineId) {
      return res.status(400).json({ error: 'cartId dan lineId wajib diisi.' });
    }
    const cart = await removeCartLines(String(cartId), [String(lineId)]);
    res.json({ cart });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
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

    const cart = await createCart(lines);
    res.json({ checkoutUrl: cart.checkoutUrl });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
