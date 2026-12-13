import * as api from '../services/api.js';
import { escapeHtml, formatRupiah, formatWaHref, STATUS_META, PAYMENT_META } from '../utils/formatters.js';
import { renderEmptyState, showToast } from '../utils/components.js';

  const STAGES = [
    { key: 'received', title: 'Pesanan Diterima', desc: 'Dikonfirmasi sistem Kopi Y' },
    { key: 'brewing', title: 'Sedang Diseduh & Disiapkan', desc: 'Barista meracik dan mengemas minuman' },
    { key: 'delivery', title: 'Kurir Menuju Lokasimu', desc: 'Pesanan dalam perjalanan ke alamat tujuan' },
    { key: 'completed', title: 'Pesanan Tiba & Selesai', desc: 'Serah terima pesanan selesai' },
  ];

  const els = {
    root: document.getElementById('tracking-root'),
    refreshBtn: document.getElementById('refresh-tracking-btn'),
  };

  function getRequestedOrderId() {
    const params = new URLSearchParams(globalThis.location.search);
    return params.get('id') || api.getLastBuyerOrderId() || 'KY-1024';
  }

  function renderStepper(order) {
    const activeIdx = STAGES.findIndex((s) => s.key === order.status);

    return STAGES.map((stage, idx) => {
      const isDone = idx < activeIdx || (order.status === 'completed' && idx === activeIdx);
      const isCurrent = idx === activeIdx && order.status !== 'completed';
      const timeLabel = order.timeline?.[stage.key] || (isCurrent ? 'Sekarang' : '--:--');

      const nodeHtml = isDone
        ? `<div class="relative z-10 w-8 h-8 rounded-full bg-kopiy-warm text-kopiy-accent-text flex items-center justify-center shrink-0 border border-kopiy-accent/30">
             <span class="material-symbols-outlined text-[18px] icon-filled">check_circle</span>
           </div>`
        : isCurrent
        ? `<div class="relative z-10 w-8 h-8 rounded-full bg-kopiy-accent text-white flex items-center justify-center shrink-0 shadow-sm">
             <span class="relative flex h-3 w-3">
               <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
               <span class="relative inline-flex rounded-full h-3 w-3 bg-white"></span>
             </span>
           </div>`
        : `<div class="relative z-10 w-8 h-8 rounded-full bg-kopiy-subtle text-kopiy-muted flex items-center justify-center shrink-0 border border-kopiy-border">
             <span class="material-symbols-outlined text-[17px]">schedule</span>
           </div>`;

      return `
        <div class="relative flex items-start gap-3.5 ${idx < STAGES.length - 1 ? 'pb-5' : ''}">
          ${nodeHtml}
          <div class="flex-1 min-w-0 pt-0.5 ${!isDone && !isCurrent ? 'opacity-65' : ''}">
            <div class="flex items-baseline justify-between gap-2">
              <p class="text-sm font-bold ${isCurrent ? 'text-kopiy-accent-text' : 'text-kopiy-primary'} truncate">${stage.title}</p>
              <span class="text-[11px] font-label font-semibold ${isCurrent ? 'text-kopiy-accent-text' : 'text-kopiy-muted'} tabular-nums shrink-0">${escapeHtml(timeLabel)}</span>
            </div>
            <p class="text-xs text-kopiy-muted mt-0.5">${stage.desc}</p>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderCourierCard(order) {
    const courier = api.getCourierById(order.courierId);
    if (!courier) {
      return `
        <section class="bg-kopiy-surface border border-kopiy-border rounded-2xl p-4 sm:p-5 shadow-soft flex items-center gap-3">
          <div class="w-11 h-11 rounded-full bg-kopiy-subtle text-kopiy-accent flex items-center justify-center shrink-0">
            <span class="material-symbols-outlined text-[22px]">two_wheeler</span>
          </div>
          <div>
            <p class="text-xs font-label uppercase tracking-wider text-kopiy-muted">Kurir Pengantar</p>
            <p class="text-sm font-bold text-kopiy-primary">Menunggu penugasan kurir dari outlet</p>
            <p class="text-xs text-kopiy-muted mt-0.5">Info kurir muncul setelah pesanan selesai diseduh.</p>
          </div>
        </section>
      `;
    }

    const waUrl = formatWaHref(
      courier.phone,
      `Halo ${courier.name}, saya pemesan Kopi Y #${order.id} atas nama ${order.customerName}.`
    );

    return `
      <section class="bg-kopiy-surface border border-kopiy-border rounded-2xl p-4 sm:p-5 shadow-soft space-y-3">
        <div class="flex items-center justify-between gap-2">
          <span class="text-[11px] font-label font-semibold uppercase tracking-wider text-kopiy-muted">Kurir Pengantar</span>
          <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-kopiy-subtle text-kopiy-accent-text text-[11px] font-semibold border border-kopiy-border">
            <span class="material-symbols-outlined text-[13px]">verified</span>
            Kurir Resmi Kopi Y
          </span>
        </div>

        <div class="flex items-center gap-3">
          <div class="w-12 h-12 rounded-full bg-kopiy-warm text-kopiy-primary font-bold flex items-center justify-center text-base shrink-0 border border-kopiy-border">
            ${escapeHtml(courier.name.charAt(0))}
          </div>
          <div class="min-w-0">
            <h3 class="text-base font-bold text-kopiy-primary truncate">${escapeHtml(courier.name)}</h3>
            <p class="text-xs text-kopiy-muted flex items-center gap-1 mt-0.5">
              <span class="material-symbols-outlined text-[14px] text-kopiy-accent">moped</span>
              <span>${escapeHtml(courier.vehicle)} • <strong class="text-kopiy-ink">${escapeHtml(courier.plate)}</strong></span>
            </p>
          </div>
        </div>

        <a href="${waUrl}" target="_blank" rel="noopener noreferrer"
          class="w-full py-2.5 px-4 rounded-xl bg-kopiy-subtle hover:bg-kopiy-warm border border-kopiy-border text-kopiy-primary text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors">
          <span class="material-symbols-outlined text-[18px] text-kopiy-accent">chat</span>
          <span>Hubungi ${escapeHtml(courier.name)} via WhatsApp</span>
        </a>
      </section>
    `;
  }

  async function renderOrderTracking(showRefreshedToast = false) {
    const orderId = getRequestedOrderId();
    const order = await api.getOrderById(orderId);

    if (!order) {
      els.root.innerHTML = renderEmptyState({
        icon: 'receipt_long',
        title: `Pesanan #${orderId} tidak ditemukan`,
        description: 'Pastikan nomor pesanan benar atau kembali ke halaman pencarian pesanan.',
        actionHtml: `<a href="./cek-pesanan.html" class="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-kopiy-primary text-white text-xs font-bold hover:bg-kopiy-primary-hover transition-colors">Cari Nomor Pesanan</a>`,
      });
      return;
    }

    const meta = STATUS_META[order.status] ?? STATUS_META.received;
    const payment = PAYMENT_META[order.paymentMethod] ?? PAYMENT_META.qris;
    const csWaUrl = formatWaHref(
      api.STORE_CS_PHONE,
      `Halo CS Kopi Y, saya ingin menanyakan pesanan #${order.id} atas nama ${order.customerName}.`
    );

    const itemsMarkup = order.items
      .map(
        (item) => `
          <div class="flex items-start justify-between gap-2 bg-kopiy-canvas p-2.5 rounded-lg border border-kopiy-border/70">
            <div class="min-w-0">
              <p class="text-xs font-bold text-kopiy-ink">${item.qty}x ${escapeHtml(item.name)}</p>
              ${item.note ? `<p class="text-[11px] text-kopiy-muted">${escapeHtml(item.note)}</p>` : ''}
            </div>
            <span class="text-xs font-semibold text-kopiy-primary tabular-nums shrink-0">${formatRupiah(item.price * item.qty)}</span>
          </div>
        `
      )
      .join('');

    els.root.innerHTML = `
      <section class="bg-kopiy-surface border border-kopiy-border rounded-2xl p-4 sm:p-5 shadow-soft space-y-3">
        <div class="flex items-center justify-between gap-2">
          <span class="px-3 py-1 rounded-full bg-kopiy-subtle border border-kopiy-border text-kopiy-accent-text font-label text-xs font-bold tabular-nums">
            #${escapeHtml(order.id)}
          </span>
          <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-kopiy-subtle text-kopiy-accent-text font-label text-[11px] font-semibold">
            ${order.status !== 'completed' ? '<span class="w-1.5 h-1.5 rounded-full bg-kopiy-accent animate-pulse"></span>Live Tracking' : 'Selesai'}
          </span>
        </div>

        <div>
          <h2 class="text-xl font-extrabold text-kopiy-primary leading-snug">${escapeHtml(meta.headline)}</h2>
          <p class="text-xs sm:text-sm text-kopiy-muted mt-1">${escapeHtml(meta.eta)}</p>
        </div>

        <div class="space-y-2 pt-1">
          <div class="w-full h-2.5 rounded-full bg-kopiy-warm overflow-hidden">
            <div class="h-full bg-kopiy-accent rounded-full transition-all duration-500" style="width: ${meta.progress}%;"></div>
          </div>
          <div class="flex items-center justify-between text-[11px] font-label font-medium text-kopiy-muted">
            <span class="${meta.progress >= 25 ? 'text-kopiy-primary font-semibold' : ''}">Diterima</span>
            <span class="${meta.progress >= 55 ? 'text-kopiy-primary font-semibold' : ''}">Seduh</span>
            <span class="${meta.progress >= 80 ? 'text-kopiy-accent-text font-semibold' : ''}">Diantar</span>
            <span class="${meta.progress === 100 ? 'text-emerald-800 font-semibold' : ''}">Tiba</span>
          </div>
        </div>
      </section>

      <section class="bg-kopiy-surface border border-kopiy-border rounded-2xl p-4 sm:p-5 shadow-soft">
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-base font-bold text-kopiy-primary">Riwayat Progres</h3>
          <span class="text-[11px] font-label text-kopiy-muted uppercase tracking-wider">WITA</span>
        </div>
        <div class="relative">
          <div aria-hidden="true" class="absolute left-4 top-4 bottom-4 w-0.5 bg-kopiy-border"></div>
          ${renderStepper(order)}
        </div>
      </section>

      ${renderCourierCard(order)}

      <section class="bg-kopiy-surface border border-kopiy-border rounded-2xl shadow-soft overflow-hidden">
        <button id="accordion-toggle" type="button" aria-expanded="false"
          class="w-full p-4 sm:p-5 flex items-center justify-between text-left hover:bg-kopiy-subtle/40 transition-colors">
          <div class="min-w-0 pr-3">
            <span class="block text-[11px] font-label uppercase tracking-wider text-kopiy-accent-text font-semibold">Rincian Pembelian</span>
            <span class="block text-sm sm:text-base font-bold text-kopiy-primary tabular-nums mt-0.5">${order.items.length} Menu • ${formatRupiah(order.total)}</span>
            <span class="block text-xs text-kopiy-muted">${escapeHtml(payment.badge)}</span>
          </div>
          <div id="accordion-arrow" class="w-8 h-8 rounded-full bg-kopiy-subtle border border-kopiy-border flex items-center justify-center shrink-0 text-kopiy-primary transition-transform duration-200">
            <span class="material-symbols-outlined text-[20px]">expand_more</span>
          </div>
        </button>

        <div id="accordion-content" class="hidden px-4 sm:px-5 pb-4 sm:pb-5 pt-2 border-t border-kopiy-border space-y-2.5">
          ${itemsMarkup}
          <div class="flex items-center justify-between text-xs text-kopiy-muted px-1 pt-1">
            <span>Ongkir Flat Denpasar</span>
            <span class="font-semibold text-kopiy-ink tabular-nums">${formatRupiah(order.shippingFee)}</span>
          </div>
          <div class="p-3 rounded-xl bg-kopiy-subtle border border-kopiy-border flex items-start gap-2">
            <span class="material-symbols-outlined text-kopiy-accent text-[18px] shrink-0 mt-0.5">location_on</span>
            <div class="text-xs">
              <span class="font-label font-semibold uppercase text-kopiy-accent-text block">Alamat Pengantaran</span>
              <p class="text-kopiy-ink mt-0.5">${escapeHtml(order.address)}</p>
            </div>
          </div>
        </div>
      </section>

      <a href="${csWaUrl}" target="_blank" rel="noopener noreferrer"
        class="w-full py-3 rounded-xl bg-kopiy-surface border border-kopiy-border hover:bg-kopiy-subtle text-kopiy-primary text-xs font-bold inline-flex items-center justify-center gap-2 shadow-soft transition-colors">
        <span class="material-symbols-outlined text-[18px] text-kopiy-accent">support_agent</span>
        <span>Bantuan &amp; CS Kopi Y</span>
      </a>
    `;

    const toggleBtn = document.getElementById('accordion-toggle');
    const content = document.getElementById('accordion-content');
    const arrow = document.getElementById('accordion-arrow');

    toggleBtn?.addEventListener('click', () => {
      const isHidden = content.classList.contains('hidden');
      content.classList.toggle('hidden', !isHidden);
      arrow.classList.toggle('rotate-180', isHidden);
      toggleBtn.setAttribute('aria-expanded', String(isHidden));
    });

    if (showRefreshedToast) {
      showToast(`Status #${order.id} diperbarui`);
    }
  }

  async function init() {
    await renderOrderTracking(false);

    els.refreshBtn?.addEventListener('click', () => {
      renderOrderTracking(true);
    });

    // Live sync when Admin updates order in another tab
    globalThis.addEventListener('storage', (e) => {
      if (e.key === api.STORAGE_KEYS.ORDERS) {
        renderOrderTracking(false);
      }
    });
  }

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
