import * as api from '../services/api.js';
import { formatCurrentWita } from '../utils/formatters.js';
import { renderOrderCard, renderEmptyState, showToast } from '../utils/components.js';

  const state = {
    status: 'all',
    query: '',
  };

  const els = {
    logoutBtn: document.getElementById('logout-btn'),
    refreshBtn: document.getElementById('refresh-orders-btn'),
    refreshIcon: document.getElementById('refresh-icon'),
    lastSyncTime: document.getElementById('last-sync-time'),
    metricProcess: document.getElementById('metric-process'),
    metricDelivery: document.getElementById('metric-delivery'),
    metricCompleted: document.getElementById('metric-completed'),
    orderFilters: document.getElementById('order-filters'),
    searchInput: document.getElementById('order-search'),
    ordersStream: document.getElementById('orders-stream'),
  };

  function updateMetricsAndCounts(allOrders) {
    const counts = {
      all: allOrders.length,
      received: 0,
      brewing: 0,
      delivery: 0,
      completed: 0,
    };

    allOrders.forEach((order) => {
      if (counts[order.status] !== undefined) {
        counts[order.status] += 1;
      }
    });

    els.metricProcess.textContent = String(counts.received + counts.brewing);
    els.metricDelivery.textContent = String(counts.delivery);
    els.metricCompleted.textContent = String(counts.completed);

    Object.entries(counts).forEach(([key, val]) => {
      const span = els.orderFilters?.querySelector(`.count-${key}`);
      if (span) span.textContent = String(val);
    });
  }

  function renderFilterPills() {
    const pills = els.orderFilters?.querySelectorAll('.order-filter-pill') ?? [];
    pills.forEach((pill) => {
      const isActive = pill.dataset.status === state.status;
      pill.setAttribute('aria-pressed', String(isActive));
      pill.className = isActive
        ? 'order-filter-pill shrink-0 whitespace-nowrap px-3.5 py-2 rounded-full bg-kopiy-primary text-white border border-kopiy-primary text-xs font-semibold transition-colors'
        : 'order-filter-pill shrink-0 whitespace-nowrap px-3.5 py-2 rounded-full bg-white border border-kopiy-border text-kopiy-muted hover:border-kopiy-accent text-xs font-medium transition-colors';
    });
  }

  async function loadAndRender() {
    const [allOrders, filteredOrders] = await Promise.all([
      api.getOrders(),
      api.getOrders({ status: state.status, query: state.query }),
    ]);

    updateMetricsAndCounts(allOrders);
    renderFilterPills();

    if (filteredOrders.length === 0) {
      const hasFilter = state.status !== 'all' || state.query.trim() !== '';
      els.ordersStream.innerHTML = renderEmptyState({
        icon: 'receipt_long',
        title: 'Tidak ada pesanan yang sesuai',
        description: hasFilter
          ? 'Coba ubah filter status atau bersihkan kata kunci pencarian.'
          : 'Belum ada pesanan masuk hari ini.',
        actionHtml: hasFilter
          ? `<button type="button" id="reset-orders-filter" class="px-4 py-2 rounded-xl bg-kopiy-primary text-white text-xs font-bold hover:bg-kopiy-primary-hover transition-colors">Tampilkan Semua Pesanan</button>`
          : '',
      });
      return;
    }

    const couriers = api.getCouriers();
    els.ordersStream.innerHTML = filteredOrders
      .map((order) => renderOrderCard(order, couriers))
      .join('');
  }

  async function handleSaveOrder(card, orderId) {
    const courierSelect = card.querySelector('select[data-role="courier-select"]');
    const statusSelect = card.querySelector('select[data-role="status-select"]');
    if (!courierSelect || !statusSelect) return;

    const nextStatus = statusSelect.value;
    const nextCourier = courierSelect.value;

    if (nextStatus === 'delivery' && !nextCourier) {
      showToast('Pilih kurir terlebih dahulu sebelum status Dalam Pengantaran.', 'error');
      courierSelect.focus();
      return;
    }

    try {
      await api.updateOrder(orderId, { status: nextStatus, courierId: nextCourier });
      await loadAndRender();
      showToast(`Pesanan #${orderId} diperbarui`);
    } catch (err) {
      showToast(err.message || 'Gagal memperbarui pesanan.', 'error');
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

    els.refreshBtn?.addEventListener('click', async () => {
      els.refreshIcon?.classList.add('rotate-180');
      await loadAndRender();
      els.lastSyncTime.textContent = `${formatCurrentWita()} WITA`;
      setTimeout(() => els.refreshIcon?.classList.remove('rotate-180'), 300);
      showToast('Data pesanan disinkronkan');
    });

    els.orderFilters?.addEventListener('click', (e) => {
      const btn = e.target.closest('.order-filter-pill');
      if (!btn) return;
      state.status = btn.dataset.status ?? 'all';
      loadAndRender();
    });

    els.searchInput?.addEventListener('input', (e) => {
      state.query = e.target.value;
      loadAndRender();
    });

    els.ordersStream?.addEventListener('click', (e) => {
      const resetBtn = e.target.closest('#reset-orders-filter');
      if (resetBtn) {
        state.status = 'all';
        state.query = '';
        if (els.searchInput) els.searchInput.value = '';
        loadAndRender();
        return;
      }

      const saveBtn = e.target.closest('button[data-action="save-order"]');
      if (!saveBtn) return;

      const card = saveBtn.closest('article[data-order-id]');
      const orderId = saveBtn.dataset.orderId;
      if (card && orderId) {
        handleSaveOrder(card, orderId);
      }
    });

    // Live sync when buyer creates order in another tab
    globalThis.addEventListener('storage', (e) => {
      if (e.key === api.STORAGE_KEYS.ORDERS) {
        loadAndRender();
        els.lastSyncTime.textContent = `${formatCurrentWita()} WITA`;
      }
    });
  }

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
