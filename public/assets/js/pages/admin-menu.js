import * as api from '../services/api.js';
import { validateProductForm } from '../utils/formatters.js';
import { renderAdminProductRow, renderEmptyState, showToast } from '../utils/components.js';

  const state = {
    category: 'all',
    query: '',
    products: [],
    editingId: null,
    deletingId: null,
  };

  const els = {
    logoutBtn: document.getElementById('logout-btn'),
    addBtn: document.getElementById('add-product-btn'),
    metricTotal: document.getElementById('metric-total-menu'),
    metricReady: document.getElementById('metric-ready-menu'),
    metricRate: document.getElementById('metric-ready-rate'),
    metricSoldOut: document.getElementById('metric-soldout-menu'),
    catCountAll: document.getElementById('cat-count-all'),
    searchInput: document.getElementById('product-search'),
    catFilters: document.getElementById('menu-category-filters'),
    rowsContainer: document.getElementById('product-rows-container'),
    footerSummary: document.getElementById('menu-footer-summary'),
    modal: document.getElementById('product-modal'),
    modalHeading: document.getElementById('modal-heading'),
    closeModalBtn: document.getElementById('close-modal-btn'),
    cancelModalBtn: document.getElementById('cancel-modal-btn'),
    productForm: document.getElementById('product-form'),
    modalName: document.getElementById('modal-name'),
    modalCategory: document.getElementById('modal-category'),
    modalPrice: document.getElementById('modal-price'),
    modalVariant: document.getElementById('modal-variant'),
    modalAvailable: document.getElementById('modal-available'),
    modalVariantNote: document.getElementById('modal-variant-note'),
    modalDescription: document.getElementById('modal-description'),
    modalImage: document.getElementById('modal-image'),
    imagePreview: document.getElementById('modal-image-preview'),
    imageFallback: document.getElementById('modal-image-fallback'),
    clearImageBtn: document.getElementById('clear-image-btn'),
    errName: document.getElementById('err-modal-name'),
    errCategory: document.getElementById('err-modal-category'),
    errPrice: document.getElementById('err-modal-price'),
    errVariant: document.getElementById('err-modal-variant'),
    errImage: document.getElementById('err-modal-image'),
    deleteModal: document.getElementById('delete-modal'),
    deleteModalDesc: document.getElementById('delete-modal-desc'),
    cancelDeleteBtn: document.getElementById('cancel-delete-btn'),
    confirmDeleteBtn: document.getElementById('confirm-delete-btn'),
  };

  function updateMetrics(allProducts) {
    const total = allProducts.length;
    const ready = allProducts.filter((p) => p.available).length;
    const soldOut = total - ready;
    const rate = total > 0 ? ((ready / total) * 100).toFixed(1).replace('.0', '') : '0';

    els.metricTotal.textContent = String(total);
    els.metricReady.textContent = String(ready);
    els.metricRate.textContent = `${rate}%`;
    els.metricSoldOut.textContent = String(soldOut);
    if (els.catCountAll) els.catCountAll.textContent = String(total);
  }

  function renderCategoryPills() {
    const pills = els.catFilters?.querySelectorAll('.menu-cat-pill') ?? [];
    pills.forEach((pill) => {
      const isActive = pill.dataset.category === state.category;
      pill.setAttribute('aria-pressed', String(isActive));
      pill.className = isActive
        ? 'menu-cat-pill shrink-0 whitespace-nowrap px-3.5 py-2 rounded-full bg-kopiy-primary text-white border border-kopiy-primary text-xs font-semibold transition-colors'
        : 'menu-cat-pill shrink-0 whitespace-nowrap px-3.5 py-2 rounded-full bg-white border border-kopiy-border text-kopiy-muted hover:border-kopiy-accent text-xs font-medium transition-colors';
    });
  }

  async function loadAndRender() {
    const [allProducts, filteredProducts] = await Promise.all([
      api.getProducts(),
      api.getProducts({ category: state.category, query: state.query }),
    ]);

    state.products = allProducts;
    updateMetrics(allProducts);
    renderCategoryPills();

    els.footerSummary.textContent = `Menampilkan ${filteredProducts.length} dari ${allProducts.length} item menu terdaftar`;

    if (filteredProducts.length === 0) {
      const hasFilter = state.category !== 'all' || state.query.trim() !== '';
      els.rowsContainer.innerHTML = `<div class="p-6">${renderEmptyState({
        icon: 'local_cafe',
        title: 'Menu tidak ditemukan',
        description: hasFilter
          ? 'Coba ubah filter kategori atau kata kunci pencarian.'
          : 'Belum ada produk menu yang terdaftar.',
        actionHtml: hasFilter
          ? `<button type="button" id="reset-menu-filter" class="px-4 py-2 rounded-xl bg-kopiy-primary text-white text-xs font-bold hover:bg-kopiy-primary-hover transition-colors">Tampilkan Semua</button>`
          : '',
      })}</div>`;
      return;
    }

    els.rowsContainer.innerHTML = filteredProducts.map(renderAdminProductRow).join('');
  }

  function clearFormErrors() {
    [
      [els.modalName, els.errName],
      [els.modalCategory, els.errCategory],
      [els.modalPrice, els.errPrice],
      [els.modalVariant, els.errVariant],
      [els.modalImage, els.errImage],
    ].forEach(([input, err]) => {
      input.classList.remove('border-kopiy-danger');
      err.classList.add('hidden');
      err.textContent = '';
    });
  }

  function showFormErrors(errors = {}) {
    const map = [
      [els.modalName, els.errName, errors.name],
      [els.modalCategory, els.errCategory, errors.category],
      [els.modalPrice, els.errPrice, errors.price],
      [els.modalVariant, els.errVariant, errors.variant],
      [els.modalImage, els.errImage, errors.image],
    ];
    let firstInvalid = null;
    map.forEach(([input, errEl, msg]) => {
      if (msg) {
        errEl.textContent = msg;
        errEl.classList.remove('hidden');
        input.classList.add('border-kopiy-danger');
        if (!firstInvalid) firstInvalid = input;
      }
    });
    firstInvalid?.focus();
  }

  function updateImagePreview(rawUrl) {
    const clean = String(rawUrl ?? '').trim();
    els.clearImageBtn?.classList.toggle('hidden', clean.length === 0);

    const isSafePreview =
      clean.length > 0 &&
      ((clean.startsWith('/') && !clean.startsWith('//')) || /^https?:\/\//i.test(clean));

    if (!isSafePreview) {
      els.imagePreview.src = '';
      els.imagePreview.classList.add('hidden');
      els.imageFallback.classList.remove('hidden');
      return;
    }

    els.imagePreview.onload = () => {
      els.imagePreview.classList.remove('hidden');
      els.imageFallback.classList.add('hidden');
    };
    els.imagePreview.onerror = () => {
      els.imagePreview.classList.add('hidden');
      els.imageFallback.classList.remove('hidden');
    };
    els.imagePreview.src = clean;
  }

  function openProductModal(product = null) {
    clearFormErrors();
    state.editingId = product?.id ?? null;

    if (product) {
      els.modalHeading.textContent = 'Edit Produk Menu';
      els.modalName.value = product.name;
      els.modalCategory.value = product.category;
      els.modalPrice.value = String(product.price);
      els.modalVariant.value = product.variant;
      els.modalAvailable.value = String(Boolean(product.available));
      els.modalVariantNote.value = product.variantNote || '';
      els.modalDescription.value = product.description || '';
      els.modalImage.value = product.image || '';
    } else {
      els.modalHeading.textContent = 'Tambah Produk Menu';
      els.productForm.reset();
      els.modalCategory.value = 'Espresso Based';
      els.modalAvailable.value = 'true';
      els.modalImage.value = '';
    }

    updateImagePreview(els.modalImage.value);
    els.modal.classList.remove('hidden');
    els.modalName.focus();
  }

  function closeProductModal() {
    els.modal.classList.add('hidden');
    state.editingId = null;
  }

  function openDeleteModal(product) {
    state.deletingId = product.id;
    els.deleteModalDesc.textContent = `Menu "${product.name}" akan dihapus permanen dari katalog pembeli dan admin.`;
    els.deleteModal.classList.remove('hidden');
    els.confirmDeleteBtn.focus();
  }

  function closeDeleteModal() {
    els.deleteModal.classList.add('hidden');
    state.deletingId = null;
  }

  async function handleFormSubmit(e) {
    e.preventDefault();
    clearFormErrors();

    const payload = {
      name: els.modalName.value,
      category: els.modalCategory.value,
      price: els.modalPrice.value,
      variant: els.modalVariant.value,
      variantNote: els.modalVariantNote.value,
      description: els.modalDescription.value,
      image: els.modalImage.value,
      available: els.modalAvailable.value === 'true',
    };

    const { valid, errors } = validateProductForm(payload);
    if (!valid) {
      showFormErrors(errors);
      return;
    }

    try {
      if (state.editingId) {
        await api.updateProduct(state.editingId, {
          ...payload,
          tag: payload.category,
        });
        showToast(`Perubahan "${payload.name.trim()}" disimpan`);
      } else {
        await api.createProduct(payload);
        showToast(`Produk baru "${payload.name.trim()}" ditambahkan`);
      }
      closeProductModal();
      await loadAndRender();
    } catch (err) {
      showToast(err.message || 'Gagal menyimpan produk.', 'error');
    }
  }

  async function init() {
    if (!api.isAdminAuthenticated()) {
      globalThis.location.replace('./login.html');
      return;
    }

    await loadAndRender();

    els.logoutBtn?.addEventListener('click', () => {
      api.logoutAdmin();
      globalThis.location.replace('./login.html');
    });

    els.addBtn?.addEventListener('click', () => openProductModal(null));
    els.closeModalBtn?.addEventListener('click', closeProductModal);
    els.cancelModalBtn?.addEventListener('click', closeProductModal);
    els.productForm?.addEventListener('submit', handleFormSubmit);
    els.modalImage?.addEventListener('input', (e) => {
      updateImagePreview(e.target.value);
    });
    els.clearImageBtn?.addEventListener('click', () => {
      els.modalImage.value = '';
      updateImagePreview('');
      els.modalImage.focus();
    });

    els.cancelDeleteBtn?.addEventListener('click', closeDeleteModal);
    els.confirmDeleteBtn?.addEventListener('click', async () => {
      if (!state.deletingId) return;
      try {
        await api.deleteProduct(state.deletingId);
        closeDeleteModal();
        await loadAndRender();
        showToast('Produk dihapus dari daftar menu');
      } catch (err) {
        closeDeleteModal();
        showToast(err.message || 'Gagal menghapus produk.', 'error');
      }
    });

    els.searchInput?.addEventListener('input', (e) => {
      state.query = e.target.value;
      loadAndRender();
    });

    els.catFilters?.addEventListener('click', (e) => {
      const btn = e.target.closest('.menu-cat-pill');
      if (!btn) return;
      state.category = btn.dataset.category ?? 'all';
      loadAndRender();
    });

    els.rowsContainer?.addEventListener('click', async (e) => {
      const resetBtn = e.target.closest('#reset-menu-filter');
      if (resetBtn) {
        state.category = 'all';
        state.query = '';
        if (els.searchInput) els.searchInput.value = '';
        loadAndRender();
        return;
      }

      const btn = e.target.closest('button[data-action]');
      if (!btn) return;

      const productId = btn.dataset.productId;
      const action = btn.dataset.action;
      const product = state.products.find((p) => String(p.id) === String(productId));
      if (!product) return;

      if (action === 'toggle') {
        try {
          const updated = await api.toggleProductAvailability(productId);
          await loadAndRender();
          showToast(`${updated.name} ditandai ${updated.available ? 'TERSEDIA' : 'HABIS'}`);
        } catch (err) {
          showToast(err.message || 'Gagal mengubah status produk.', 'error');
        }
      } else if (action === 'edit') {
        openProductModal(product);
      } else if (action === 'delete') {
        openDeleteModal(product);
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!els.modal.classList.contains('hidden')) closeProductModal();
        if (!els.deleteModal.classList.contains('hidden')) closeDeleteModal();
      }
    });
  }

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
