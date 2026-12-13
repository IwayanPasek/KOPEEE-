import * as api from '../services/api.js';
import { formatRupiah } from '../utils/formatters.js';
import { renderProductCard, renderEmptyState, showToast } from '../utils/components.js';

  const state = {
    category: 'all',
    query: '',
    products: [],
    cart: [],
  };

  const els = {
    searchInput: document.getElementById('menu-search'),
    categoryNav: document.getElementById('category-filters'),
    menuCount: document.getElementById('menu-count'),
    productGrid: document.getElementById('product-grid'),
    cartBar: document.getElementById('cart-bar'),
    cartBadgeCount: document.getElementById('cart-badge-count'),
    cartSummaryCount: document.getElementById('cart-summary-count'),
    cartSummaryTotal: document.getElementById('cart-summary-total'),
    activeOrderDot: document.getElementById('active-order-dot'),
  };

  function getCartQtyMap() {
    return state.cart.reduce((map, item) => {
      map[item.productId] = item.qty;
      return map;
    }, {});
  }

  function renderCategoryPills() {
    const pills = els.categoryNav?.querySelectorAll('.cat-pill') ?? [];
    pills.forEach((pill) => {
      const isActive = pill.dataset.category === state.category;
      pill.setAttribute('aria-pressed', String(isActive));
      pill.className = isActive
        ? 'cat-pill shrink-0 whitespace-nowrap px-4 py-2 rounded-full bg-kopiy-primary text-white border border-kopiy-primary text-xs font-semibold transition-colors'
        : 'cat-pill shrink-0 whitespace-nowrap px-4 py-2 rounded-full bg-white border border-kopiy-border text-kopiy-muted hover:border-kopiy-accent hover:text-kopiy-primary text-xs font-medium transition-colors';
    });
  }

  function renderCatalog() {
    const qtyMap = getCartQtyMap();
    els.menuCount.textContent = `${state.products.length} Menu`;

    if (state.products.length === 0) {
      els.productGrid.className = 'block';
      els.productGrid.innerHTML = renderEmptyState({
        icon: 'search_off',
        title: 'Menu tidak ditemukan',
        description: 'Coba ubah kata kunci pencarian atau pilih kategori lain.',
        actionHtml: `<button type="button" id="reset-filter-btn" class="px-4 py-2 rounded-xl bg-kopiy-primary text-white text-xs font-bold hover:bg-kopiy-primary-hover transition-colors">Tampilkan Semua Menu</button>`,
      });
      return;
    }

    els.productGrid.className = 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5';
    els.productGrid.innerHTML = state.products
      .map((product) => renderProductCard(product, qtyMap[product.id] ?? 0))
      .join('');
  }

  function renderCartBar() {
    const totalItems = state.cart.reduce((sum, item) => sum + item.qty, 0);
    const totalAmount = state.cart.reduce((sum, item) => sum + item.price * item.qty, 0);

    if (totalItems === 0) {
      els.cartBar.classList.add('hidden');
      return;
    }

    els.cartBar.classList.remove('hidden');
    els.cartBadgeCount.textContent = String(totalItems);
    els.cartSummaryCount.textContent = `${totalItems} Item`;
    els.cartSummaryTotal.textContent = formatRupiah(totalAmount);
  }

  async function refreshActiveOrderIndicator() {
    const lastOrderId = api.getLastBuyerOrderId();
    if (!lastOrderId || !els.activeOrderDot) return;
    const order = await api.getOrderById(lastOrderId);
    const isActive = Boolean(order && order.status !== 'completed');
    els.activeOrderDot.classList.toggle('hidden', !isActive);
    els.activeOrderDot.classList.toggle('inline-flex', isActive);
  }

  async function loadAndRender() {
    const [products, cart] = await Promise.all([
      api.getProducts({ category: state.category, query: state.query }),
      api.getCart(),
    ]);
    state.products = products;
    state.cart = cart;
    renderCategoryPills();
    renderCatalog();
    renderCartBar();
  }

  async function init() {
    await Promise.all([loadAndRender(), refreshActiveOrderIndicator()]);

    els.searchInput?.addEventListener('input', (e) => {
      state.query = e.target.value;
      loadAndRender();
    });

    els.categoryNav?.addEventListener('click', (e) => {
      const btn = e.target.closest('.cat-pill');
      if (!btn) return;
      state.category = btn.dataset.category ?? 'all';
      loadAndRender();
    });

    els.productGrid?.addEventListener('click', async (e) => {
      const resetBtn = e.target.closest('#reset-filter-btn');
      if (resetBtn) {
        state.category = 'all';
        state.query = '';
        if (els.searchInput) els.searchInput.value = '';
        loadAndRender();
        return;
      }

      const actionBtn = e.target.closest('button[data-action]');
      if (!actionBtn) return;

      const productId = actionBtn.dataset.id;
      const delta = actionBtn.dataset.action === 'increase' ? 1 : -1;
      const prevQty = getCartQtyMap()[productId] ?? 0;

      state.cart = await api.updateCartItem(productId, delta);
      renderCatalog();
      renderCartBar();

      if (prevQty === 0 && delta > 0) {
        const product = state.products.find((p) => String(p.id) === String(productId));
        if (product) showToast(`${product.name} masuk ke keranjang`);
      }
    });

    // Sync stock & availability updates if Admin edits menu in another tab
    globalThis.addEventListener('storage', (e) => {
      if (e.key === api.STORAGE_KEYS.PRODUCTS || e.key === api.STORAGE_KEYS.ORDERS) {
        loadAndRender();
        refreshActiveOrderIndicator();
      }
    });
  }

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
