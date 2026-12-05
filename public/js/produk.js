(function () {
  const buttons = document.querySelectorAll('.variant-btn');
  const priceEl = document.getElementById('product-price');
  const stockEl = document.getElementById('product-stock');
  const addBtn = document.getElementById('add-to-cart-btn');
  const msgEl = document.getElementById('product-action-msg');
  const dataEl = document.getElementById('product-variants-data');

  if (!buttons.length || !addBtn) return;

  const variants = dataEl ? JSON.parse(dataEl.textContent) : [];
  let selectedVariant = variants[0] || null;

  function updateUI(variant) {
    selectedVariant = variant;
    if (!variant) return;

    if (priceEl) priceEl.textContent = variant.priceFormatted;
    if (stockEl) {
      stockEl.textContent = variant.availableForSale ? 'Tersedia' : 'Stok Habis';
      stockEl.className = variant.availableForSale
        ? 'rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700'
        : 'rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs font-medium text-neutral-500';
    }
    addBtn.disabled = !variant.availableForSale;
    addBtn.textContent = variant.availableForSale ? 'Tambah ke Keranjang' : 'Stok Habis';

    // Hook untuk Three.js Bima: ubah material model 3D saat varian/warna berubah
    window.dispatchEvent(new CustomEvent('nara:variant-change', { detail: variant }));
  }

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      buttons.forEach((b) => {
        b.classList.remove('border-neutral-900', 'bg-neutral-900', 'text-white');
        b.classList.add('border-neutral-200', 'bg-white', 'text-neutral-800');
      });
      btn.classList.remove('border-neutral-200', 'bg-white', 'text-neutral-800');
      btn.classList.add('border-neutral-900', 'bg-neutral-900', 'text-white');

      const found = variants.find((v) => v.id === btn.dataset.variantId);
      if (found) updateUI(found);
    });
  });

  if (selectedVariant) updateUI(selectedVariant);

  addBtn.addEventListener('click', async () => {
    if (!selectedVariant) return;
    if (msgEl) {
      msgEl.classList.add('hidden');
      msgEl.textContent = '';
    }
    addBtn.disabled = true;
    addBtn.textContent = 'Menambahkan...';
    try {
      await window.naraCart.addItem(selectedVariant.id, 1);
    } catch (err) {
      if (msgEl) {
        msgEl.textContent = err.message;
        msgEl.classList.remove('hidden');
      }
    } finally {
      addBtn.disabled = !selectedVariant.availableForSale;
      addBtn.textContent = selectedVariant.availableForSale ? 'Tambah ke Keranjang' : 'Stok Habis';
    }
  });
})();
