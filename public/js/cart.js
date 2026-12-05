const CART_ID_KEY = 'nara_shopify_cart_id';

let currentCart = null;

function getSavedCartId() {
  return localStorage.getItem(CART_ID_KEY);
}

function saveCartId(id) {
  if (id) localStorage.setItem(CART_ID_KEY, id);
  else localStorage.removeItem(CART_ID_KEY);
}

function openDrawer() {
  const drawer = document.getElementById('cart-drawer');
  if (!drawer) return;
  drawer.classList.remove('hidden');
  drawer.setAttribute('aria-hidden', 'false');
}

function closeDrawer() {
  const drawer = document.getElementById('cart-drawer');
  if (!drawer) return;
  drawer.classList.add('hidden');
  drawer.setAttribute('aria-hidden', 'true');
}

function showDrawerError(msg) {
  const el = document.getElementById('drawer-error');
  if (!el) return;
  if (!msg) {
    el.classList.add('hidden');
    el.textContent = '';
    return;
  }
  el.textContent = msg;
  el.classList.remove('hidden');
}

function renderDrawer(cart) {
  currentCart = cart;
  if (cart?.id) saveCartId(cart.id);

  const badge = document.getElementById('cart-badge');
  if (badge) badge.textContent = String(cart?.totalQuantity || 0);

  const itemsEl = document.getElementById('drawer-items');
  const subtotalEl = document.getElementById('drawer-subtotal');
  const checkoutEl = document.getElementById('drawer-checkout');

  if (itemsEl && subtotalEl && checkoutEl) {
    const items = cart?.items || [];
    itemsEl.innerHTML = '';

    if (items.length === 0) {
      itemsEl.innerHTML = '<p class="py-12 text-center text-sm text-neutral-500">Keranjang masih kosong.</p>';
      subtotalEl.textContent = 'Rp 0';
      checkoutEl.href = '#';
      checkoutEl.classList.add('pointer-events-none', 'opacity-50');
    } else {
      items.forEach((item) => {
        const row = document.createElement('div');
        row.className = 'flex items-start justify-between gap-4 border-b border-neutral-100 pb-4';
        row.innerHTML = `
          <div class="flex gap-3">
            <div class="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-neutral-100">
              ${item.image ? `<img src="${item.image}" alt="${item.title}" class="h-full w-full object-cover" />` : ''}
            </div>
            <div>
              <a href="/produk/${item.handle}" class="text-sm font-medium text-neutral-900 hover:underline">${item.title}</a>
              <p class="text-xs text-neutral-500">${item.variantTitle}</p>
              <p class="mt-1 text-xs font-medium text-neutral-700">${item.unitPriceFormatted}</p>
              <div class="mt-2 flex items-center gap-2">
                <button type="button" data-qty-minus="${item.lineId}" data-qty="${item.quantity}" class="h-6 w-6 rounded border border-neutral-200 text-xs hover:bg-neutral-100">-</button>
                <span class="min-w-5 text-center text-xs font-medium">${item.quantity}</span>
                <button type="button" data-qty-plus="${item.lineId}" data-qty="${item.quantity}" class="h-6 w-6 rounded border border-neutral-200 text-xs hover:bg-neutral-100">+</button>
                <button type="button" data-remove-line="${item.lineId}" class="ml-2 text-xs text-red-600 hover:underline">Hapus</button>
              </div>
            </div>
          </div>
          <span class="text-sm font-medium text-neutral-900">${item.lineTotalFormatted}</span>
        `;
        itemsEl.appendChild(row);
      });

      subtotalEl.textContent = cart.subtotalFormatted;
      checkoutEl.href = cart.checkoutUrl || '#';
      checkoutEl.classList.remove('pointer-events-none', 'opacity-50');

      itemsEl.querySelectorAll('[data-qty-minus]').forEach((btn) => {
        btn.addEventListener('click', () =>
          updateQuantity(btn.dataset.qtyMinus, Number(btn.dataset.qty) - 1)
        );
      });
      itemsEl.querySelectorAll('[data-qty-plus]').forEach((btn) => {
        btn.addEventListener('click', () =>
          updateQuantity(btn.dataset.qtyPlus, Number(btn.dataset.qty) + 1)
        );
      });
      itemsEl.querySelectorAll('[data-remove-line]').forEach((btn) => {
        btn.addEventListener('click', () => removeLine(btn.dataset.removeLine));
      });
    }
  }

  window.dispatchEvent(new CustomEvent('nara:cart-updated', { detail: cart }));
}

async function apiPost(url, body) {
  showDrawerError('');
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Terjadi kesalahan pada keranjang.');
  return data.cart;
}

async function loadCart() {
  const cartId = getSavedCartId();
  if (!cartId) {
    renderDrawer(null);
    return null;
  }
  try {
    const res = await fetch(`/cart/api?cartId=${encodeURIComponent(cartId)}`);
    const data = await res.json();
    if (!res.ok || !data.cart) {
      saveCartId(null);
      renderDrawer(null);
      return null;
    }
    renderDrawer(data.cart);
    return data.cart;
  } catch {
    renderDrawer(null);
    return null;
  }
}

async function addItem(variantId, quantity = 1) {
  const cart = await apiPost('/cart/api/add', {
    cartId: getSavedCartId(),
    variantId,
    quantity,
  });
  renderDrawer(cart);
  openDrawer();
  return cart;
}

async function updateQuantity(lineId, quantity) {
  try {
    const cart = await apiPost('/cart/api/update', {
      cartId: getSavedCartId(),
      lineId,
      quantity,
    });
    renderDrawer(cart);
  } catch (err) {
    showDrawerError(err.message);
  }
}

async function removeLine(lineId) {
  try {
    const cart = await apiPost('/cart/api/remove', {
      cartId: getSavedCartId(),
      lineId,
    });
    renderDrawer(cart);
  } catch (err) {
    showDrawerError(err.message);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('open-cart-drawer')?.addEventListener('click', openDrawer);
  document.getElementById('close-cart-drawer')?.addEventListener('click', closeDrawer);
  document.getElementById('cart-drawer-backdrop')?.addEventListener('click', closeDrawer);
  loadCart();
});

window.naraCart = {
  getCart: () => currentCart,
  loadCart,
  addItem,
  updateQuantity,
  removeLine,
  openDrawer,
  closeDrawer,
};
