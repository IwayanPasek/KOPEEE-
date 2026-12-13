import * as api from '../services/api.js';
import { formatRupiah, escapeHtml, validateOrderForm } from '../utils/formatters.js';
import { renderEmptyState, showToast } from '../utils/components.js';

  const PAYMENT_HINTS = {
    qris: 'Kode QRIS ditampilkan otomatis setelah pesanan dikonfirmasi.',
    va: 'Nomor Virtual Account akan dikirimkan ke WhatsApp Anda setelah konfirmasi.',
    cod: 'Siapkan uang tunai sesuai total pembayaran saat kurir tiba.',
  };

  const state = {
    cart: [],
    shippingFee: api.SHIPPING_FEE,
    paymentMethod: 'qris',
    submitting: false,
  };

  const els = {
    emptyState: document.getElementById('checkout-empty'),
    checkoutGrid: document.getElementById('checkout-grid'),
    checkoutBar: document.getElementById('checkout-bar'),
    itemsList: document.getElementById('order-items-list'),
    itemBadge: document.getElementById('summary-item-badge'),
    subtotal: document.getElementById('summary-subtotal'),
    shipping: document.getElementById('summary-shipping'),
    total: document.getElementById('summary-total'),
    ctaTotal: document.getElementById('cta-total'),
    form: document.getElementById('checkout-form'),
    nameInput: document.getElementById('receiver-name'),
    phoneInput: document.getElementById('whatsapp-number'),
    addressInput: document.getElementById('delivery-address'),
    noteInput: document.getElementById('order-note'),
    errorName: document.getElementById('error-name'),
    errorPhone: document.getElementById('error-phone'),
    errorAddress: document.getElementById('error-address'),
    paymentOptions: document.getElementById('payment-options'),
    paymentHint: document.getElementById('payment-hint'),
    submitBtn: document.getElementById('submit-order-btn'),
    successModal: document.getElementById('success-modal'),
    modalOrderId: document.getElementById('modal-order-id'),
    modalDesc: document.getElementById('modal-desc'),
    trackOrderLink: document.getElementById('track-order-link'),
  };

  function renderCartSummary() {
    if (state.cart.length === 0) {
      els.checkoutGrid.classList.add('hidden');
      els.checkoutBar.classList.add('hidden');
      els.emptyState.classList.remove('hidden');
      els.emptyState.innerHTML = renderEmptyState({
        icon: 'shopping_bag',
        title: 'Keranjangmu masih kosong',
        description: 'Pilih seduhan favoritmu dari katalog menu terlebih dahulu.',
        actionHtml: `<a href="./index.html" class="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-kopiy-primary hover:bg-kopiy-primary-hover text-white text-xs font-bold transition-colors">Lihat Menu Kopi Y</a>`,
      });
      return;
    }

    els.emptyState.classList.add('hidden');
    els.checkoutGrid.classList.remove('hidden');
    els.checkoutBar.classList.remove('hidden');

    const totalQty = state.cart.reduce((sum, item) => sum + item.qty, 0);
    const subtotal = state.cart.reduce((sum, item) => sum + item.price * item.qty, 0);
    const total = subtotal + state.shippingFee;

    els.itemBadge.textContent = `${totalQty} Menu`;
    els.subtotal.textContent = formatRupiah(subtotal);
    els.shipping.textContent = formatRupiah(state.shippingFee);
    els.total.textContent = formatRupiah(total);
    els.ctaTotal.textContent = formatRupiah(total);

    els.itemsList.innerHTML = state.cart
      .map(
        (item) => `
          <div class="py-3 flex items-start justify-between gap-3">
            <div class="flex items-start gap-3 min-w-0 flex-1">
              <div class="w-12 h-12 rounded-lg bg-kopiy-subtle border border-kopiy-border overflow-hidden shrink-0">
                <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)}" class="w-full h-full object-cover" onerror="this.style.opacity='0.2'">
              </div>
              <div class="min-w-0 flex-1">
                <p class="text-sm font-bold text-kopiy-ink truncate">${escapeHtml(item.name)}</p>
                <p class="text-xs text-kopiy-muted truncate">${escapeHtml(item.variant)}</p>
                <div class="inline-flex items-center gap-1.5 mt-2 bg-kopiy-canvas border border-kopiy-border rounded-full px-1.5 py-0.5">
                  <button type="button" data-action="decrease" data-id="${escapeHtml(item.productId)}" aria-label="Kurangi ${escapeHtml(item.name)}"
                    class="w-5 h-5 rounded-full hover:bg-kopiy-warm text-kopiy-primary flex items-center justify-center text-xs font-bold">−</button>
                  <span class="text-xs font-bold text-kopiy-ink px-1 tabular-nums">${item.qty}</span>
                  <button type="button" data-action="increase" data-id="${escapeHtml(item.productId)}" aria-label="Tambah ${escapeHtml(item.name)}"
                    class="w-5 h-5 rounded-full hover:bg-kopiy-warm text-kopiy-primary flex items-center justify-center text-xs font-bold">+</button>
                </div>
              </div>
            </div>
            <span class="text-xs sm:text-sm font-bold text-kopiy-primary tabular-nums shrink-0">${formatRupiah(item.price * item.qty)}</span>
          </div>
        `
      )
      .join('');
  }

  function renderPaymentSelection() {
    const buttons = els.paymentOptions?.querySelectorAll('.payment-option') ?? [];
    buttons.forEach((btn) => {
      const selected = btn.dataset.method === state.paymentMethod;
      btn.setAttribute('aria-checked', String(selected));

      const iconWrap = btn.querySelector('div:first-child');
      const dot = btn.querySelector('.radio-dot');

      if (selected) {
        btn.className =
          'payment-option w-full flex items-center gap-3 p-3 rounded-xl border border-kopiy-primary bg-kopiy-subtle text-left transition-colors';
        iconWrap.className = 'w-10 h-10 rounded-lg bg-kopiy-primary text-white flex items-center justify-center shrink-0';
        dot.className = 'radio-dot w-5 h-5 rounded-full bg-kopiy-primary text-white flex items-center justify-center shrink-0';
      } else {
        btn.className =
          'payment-option w-full flex items-center gap-3 p-3 rounded-xl border border-kopiy-border bg-white hover:bg-kopiy-subtle/60 text-left transition-colors';
        iconWrap.className = 'w-10 h-10 rounded-lg bg-kopiy-warm text-kopiy-primary flex items-center justify-center shrink-0';
        dot.className = 'radio-dot w-5 h-5 rounded-full border border-kopiy-border bg-white text-transparent flex items-center justify-center shrink-0';
      }
    });

    els.paymentHint.textContent = PAYMENT_HINTS[state.paymentMethod] ?? '';
  }

  function showFieldErrors(errors = {}) {
    const fields = [
      { input: els.nameInput, errEl: els.errorName, msg: errors.name },
      { input: els.phoneInput, errEl: els.errorPhone, msg: errors.phone },
      { input: els.addressInput, errEl: els.errorAddress, msg: errors.address },
    ];

    let firstInvalid = null;
    fields.forEach(({ input, errEl, msg }) => {
      if (msg) {
        errEl.textContent = msg;
        errEl.classList.remove('hidden');
        input.classList.add('border-kopiy-danger');
        if (!firstInvalid) firstInvalid = input;
      } else {
        errEl.classList.add('hidden');
        errEl.textContent = '';
        input.classList.remove('border-kopiy-danger');
      }
    });

    firstInvalid?.focus();
  }

  async function handlePlaceOrder() {
    if (state.submitting || state.cart.length === 0) return;

    const payload = {
      name: els.nameInput.value,
      phone: els.phoneInput.value,
      address: els.addressInput.value,
    };

    const { valid, errors } = validateOrderForm(payload);
    showFieldErrors(errors);
    if (!valid) {
      showToast('Lengkapi informasi pengantaran terlebih dahulu.', 'error');
      return;
    }

    state.submitting = true;
    els.submitBtn.disabled = true;

    try {
      const order = await api.createOrder({
        customerName: payload.name,
        customerPhone: payload.phone,
        address: payload.address,
        note: els.noteInput.value,
        paymentMethod: state.paymentMethod,
        items: state.cart,
      });

      els.modalOrderId.textContent = `#${order.id}`;
      els.modalDesc.textContent = `Pesanan diteruskan ke barista. Rincian & tautan pelacakan dikirim ke WhatsApp ${order.customerPhone}.`;
      els.trackOrderLink.href = `./live-tracking.html?id=${encodeURIComponent(order.id)}`;
      els.successModal.classList.remove('hidden');
      els.trackOrderLink.focus();
    } catch (err) {
      showToast(err.message || 'Gagal memproses pesanan.', 'error');
    } finally {
      state.submitting = false;
      els.submitBtn.disabled = false;
    }
  }

  async function init() {
    const [cart, shippingFee] = await Promise.all([api.getCart(), api.getShippingFee()]);
    state.cart = cart;
    state.shippingFee = shippingFee;
    renderCartSummary();
    renderPaymentSelection();

    els.itemsList?.addEventListener('click', async (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const delta = btn.dataset.action === 'increase' ? 1 : -1;
      state.cart = await api.updateCartItem(btn.dataset.id, delta);
      renderCartSummary();
    });

    els.paymentOptions?.addEventListener('click', (e) => {
      const btn = e.target.closest('.payment-option');
      if (!btn) return;
      state.paymentMethod = btn.dataset.method ?? 'qris';
      renderPaymentSelection();
    });

    [els.nameInput, els.phoneInput, els.addressInput].forEach((input) => {
      input?.addEventListener('input', () => {
        input.classList.remove('border-kopiy-danger');
      });
    });

    els.submitBtn?.addEventListener('click', handlePlaceOrder);
    els.form?.addEventListener('submit', (e) => {
      e.preventDefault();
      handlePlaceOrder();
    });
  }

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
