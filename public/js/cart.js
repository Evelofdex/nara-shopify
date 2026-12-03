const CART_KEY = 'nara_cart';

function getCart() {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveCart(items) {
  localStorage.setItem(CART_KEY, JSON.stringify(items));
}

function formatIDR(amount) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);
}

function addToCart(item) {
  const cart = getCart();
  const existing = cart.find((c) => c.variantId === item.variantId);
  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({ ...item, qty: 1 });
  }
  saveCart(cart);
}

function removeFromCart(variantId) {
  const cart = getCart().filter((c) => c.variantId !== variantId);
  saveCart(cart);
}

function clearCart() {
  saveCart([]);
}

window.naraCart = {
  getCart,
  addToCart,
  removeFromCart,
  clearCart,
  formatIDR,
};
