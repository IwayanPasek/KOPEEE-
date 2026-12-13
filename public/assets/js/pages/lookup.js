import * as api from '../services/api.js';
import { escapeHtml, formatWaHref, normalizeOrderId } from '../utils/formatters.js';
import { renderStatusBadge } from '../utils/components.js';

  const els = {
    form: document.getElementById('tracking-form'),
    input: document.getElementById('order-input'),
    clearBtn: document.getElementById('clear-btn'),
    errorBox: document.getElementById('lookup-error'),
    recentSection: document.getElementById('recent-order-section'),
    recentSlot: document.getElementById('recent-order-slot'),
    csWaLink: document.getElementById('cs-wa-link'),
  };

  function toggleClearBtn() {
    const hasVal = els.input.value.trim().length > 0;
    els.clearBtn.classList.toggle('hidden', !hasVal);
    els.clearBtn.classList.toggle('flex', hasVal);
  }

  function showError(msg) {
    if (!msg) {
      els.errorBox.classList.add('hidden');
      els.errorBox.textContent = '';
      return;
    }
    els.errorBox.textContent = msg;
    els.errorBox.classList.remove('hidden');
  }

  async function renderRecentOrder() {
    const lastId = api.getLastBuyerOrderId() || 'KY-1024';
    const order = await api.getOrderById(lastId);
    if (!order) {
      els.recentSection.classList.add('hidden');
      return;
    }

    const summaryText = order.items.map((i) => `${i.qty}x ${i.name}`).join(', ');
    els.recentSection.classList.remove('hidden');
    els.recentSlot.innerHTML = `
      <a href="./live-tracking.html?id=${encodeURIComponent(order.id)}"
        class="w-full bg-kopiy-surface border border-kopiy-border hover:border-kopiy-accent rounded-2xl p-4 shadow-soft flex items-center justify-between gap-3 transition-colors group">
        <div class="flex items-center gap-3 min-w-0">
          <div class="w-10 h-10 rounded-full bg-kopiy-warm text-kopiy-accent-text flex items-center justify-center shrink-0">
            <span class="material-symbols-outlined text-[20px]">moped</span>
          </div>
          <div class="min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="text-sm font-bold text-kopiy-primary tabular-nums">#${escapeHtml(order.id)}</span>
              ${renderStatusBadge(order.status)}
            </div>
            <p class="text-xs text-kopiy-muted truncate mt-0.5">${escapeHtml(summaryText)}</p>
          </div>
        </div>
        <span class="material-symbols-outlined text-kopiy-accent group-hover:translate-x-0.5 transition-transform shrink-0">chevron_right</span>
      </a>
    `;
  }

  async function handleSearchSubmit(e) {
    e.preventDefault();
    showError('');

    const normalized = normalizeOrderId(els.input.value);
    if (!normalized || normalized === 'KY-') {
      showError('Masukkan angka nomor pesanan terlebih dahulu (misal: 1024).');
      els.input.focus();
      return;
    }

    const order = await api.getOrderById(normalized);
    if (!order) {
      showError(`Pesanan #${normalized} tidak ditemukan. Periksa kembali nomor struk atau coba contoh 1024 / 1025 / 1026.`);
      els.input.focus();
      return;
    }

    api.setLastBuyerOrderId(order.id);
    globalThis.location.href = `./live-tracking.html?id=${encodeURIComponent(order.id)}`;
  }

  async function init() {
    els.csWaLink.href = formatWaHref(api.STORE_CS_PHONE, 'Halo Kasir Kopi Y, saya butuh bantuan cek nomor pesanan saya.');
    await renderRecentOrder();

    els.input?.addEventListener('input', (e) => {
      e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '');
      showError('');
      toggleClearBtn();
    });

    els.clearBtn?.addEventListener('click', () => {
      els.input.value = '';
      showError('');
      toggleClearBtn();
      els.input.focus();
    });

    els.form?.addEventListener('submit', handleSearchSubmit);
  }

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
