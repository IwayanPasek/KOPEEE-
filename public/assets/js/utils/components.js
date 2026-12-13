import { formatRupiah, escapeHtml, formatWaHref, STATUS_META, PAYMENT_META } from './formatters.js';

  let toastTimer = null;

  function renderStatusBadge(status) {
    const meta = STATUS_META[status] ?? STATUS_META.received;
    return `
      <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-label text-[11px] font-semibold ${meta.badgeClass}">
        <span class="w-1.5 h-1.5 rounded-full bg-current opacity-85"></span>
        ${escapeHtml(meta.label)}
      </span>
    `;
  }

  function renderProductCard(product, cartQty = 0) {
    const safeName = escapeHtml(product.name);
    const safeDesc = escapeHtml(product.description);
    const safeTag = escapeHtml(product.tag || product.category);
    const safeBadge = escapeHtml(product.badge);
    const safeImage = escapeHtml(product.image);
    const isAvailable = Boolean(product.available);

    const actionControl = !isAvailable
      ? `<span class="text-[11px] font-label font-semibold text-kopiy-danger bg-kopiy-danger-bg/60 px-2.5 py-1 rounded-lg">Habis</span>`
      : cartQty > 0
      ? `
        <div class="inline-flex items-center gap-1 bg-kopiy-subtle border border-kopiy-border rounded-full p-0.5">
          <button type="button" data-action="decrease" data-id="${escapeHtml(product.id)}"
            aria-label="Kurangi ${safeName}"
            class="w-7 h-7 rounded-full bg-white text-kopiy-primary hover:bg-kopiy-warm flex items-center justify-center transition-colors">
            <span class="material-symbols-outlined text-[16px]">remove</span>
          </button>
          <span class="w-6 text-center text-xs font-bold text-kopiy-primary tabular-nums">${cartQty}</span>
          <button type="button" data-action="increase" data-id="${escapeHtml(product.id)}"
            aria-label="Tambah ${safeName}"
            class="w-7 h-7 rounded-full bg-kopiy-primary text-white hover:bg-kopiy-primary-hover flex items-center justify-center transition-colors">
            <span class="material-symbols-outlined text-[16px]">add</span>
          </button>
        </div>
      `
      : `
        <button type="button" data-action="increase" data-id="${escapeHtml(product.id)}"
          aria-label="Tambah ${safeName} ke keranjang"
          class="w-9 h-9 rounded-full bg-kopiy-primary text-white hover:bg-kopiy-accent active:scale-95 flex items-center justify-center transition-colors shadow-sm">
          <span class="material-symbols-outlined text-[18px]">add</span>
        </button>
      `;

    return `
      <article class="bg-kopiy-surface rounded-2xl overflow-hidden border border-kopiy-border shadow-soft flex flex-col justify-between transition-colors ${isAvailable ? 'hover:border-kopiy-accent/50' : 'opacity-75'}">
        <div>
          <div class="relative w-full aspect-square overflow-hidden bg-kopiy-subtle">
            <img src="${safeImage}" alt="${safeName}" loading="lazy"
              onerror="this.style.opacity='0.2'"
              class="w-full h-full object-cover ${isAvailable ? 'transition-transform duration-300 hover:scale-105' : 'grayscale'}">
            ${safeBadge ? `<span class="absolute top-2.5 left-2.5 bg-kopiy-primary text-white text-[10px] font-label font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full">${safeBadge}</span>` : ''}
            <span class="absolute bottom-2.5 left-2.5 bg-white/95 text-kopiy-ink text-[11px] font-medium px-2.5 py-0.5 rounded-md border border-kopiy-border/70">${safeTag}</span>
          </div>
          <div class="p-3.5">
            <h3 class="font-bold text-sm text-kopiy-primary leading-snug line-clamp-1 mb-1" title="${safeName}">${safeName}</h3>
            <p class="text-xs text-kopiy-muted line-clamp-2 leading-relaxed">${safeDesc}</p>
          </div>
        </div>
        <div class="px-3.5 pb-3.5 pt-1 flex items-center justify-between gap-2">
          <div>
            <span class="block text-[10px] font-label uppercase tracking-wider text-kopiy-muted">Harga</span>
            <span class="text-sm font-extrabold text-kopiy-primary tabular-nums">${formatRupiah(product.price)}</span>
          </div>
          ${actionControl}
        </div>
      </article>
    `;
  }

  function renderOrderCard(order, couriers) {
    const payment = PAYMENT_META[order.paymentMethod] ?? PAYMENT_META.qris;
    const safeId = escapeHtml(order.id);
    const safeName = escapeHtml(order.customerName);
    const safePhone = escapeHtml(order.customerPhone);
    const safeAddress = escapeHtml(order.address);
    const safeNote = escapeHtml(order.note);
    const initial = escapeHtml((order.customerName || 'K').charAt(0).toUpperCase());

    const courierOptions = [
      `<option value="">Pilih Kurir Toko...</option>`,
      ...couriers.map(
        (c) =>
          `<option value="${escapeHtml(c.id)}" ${order.courierId === c.id ? 'selected' : ''}>${escapeHtml(c.name)}</option>`
      ),
    ].join('');

    const statusOptions = [
      { value: 'received', label: 'Pesanan Diterima' },
      { value: 'brewing', label: 'Sedang Diseduh' },
      { value: 'delivery', label: 'Dalam Pengantaran' },
      { value: 'completed', label: 'Pesanan Selesai' },
    ]
      .map(
        (opt) =>
          `<option value="${opt.value}" ${order.status === opt.value ? 'selected' : ''}>${opt.label}</option>`
      )
      .join('');

    const itemsHtml = order.items
      .map(
        (item) => `
          <div class="flex items-start justify-between gap-2 bg-white p-2.5 rounded-lg border border-kopiy-border/70">
            <div class="flex items-start gap-2 min-w-0">
              <span class="text-xs font-bold text-kopiy-accent-text tabular-nums shrink-0">${item.qty}x</span>
              <div class="min-w-0">
                <p class="text-sm font-semibold text-kopiy-ink truncate">${escapeHtml(item.name)}</p>
                ${item.note ? `<p class="text-xs text-kopiy-muted truncate">${escapeHtml(item.note)}</p>` : ''}
              </div>
            </div>
            <span class="text-xs font-semibold text-kopiy-ink tabular-nums shrink-0">${formatRupiah(item.price * item.qty)}</span>
          </div>
        `
      )
      .join('');

    const waUrl = formatWaHref(
      order.customerPhone,
      `Halo Kak ${order.customerName}, update pesanan Kopi Y #${order.id}: status saat ini "${(STATUS_META[order.status] ?? STATUS_META.received).label}".`
    );

    return `
      <article class="rounded-2xl bg-kopiy-surface border border-kopiy-border shadow-soft overflow-hidden" data-order-id="${safeId}">
        <div class="px-4 sm:px-5 py-3.5 bg-kopiy-subtle border-b border-kopiy-border flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-3 flex-wrap">
            <span class="text-base font-bold text-kopiy-primary tabular-nums">#${safeId}</span>
            <span class="inline-flex items-center gap-1 text-xs text-kopiy-muted tabular-nums">
              <span class="material-symbols-outlined text-[15px]">schedule</span>
              ${escapeHtml(order.createdAt)} WITA
            </span>
          </div>
          <div class="flex items-center gap-2 flex-wrap">
            ${renderStatusBadge(order.status)}
            <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold ${payment.isPaid ? 'bg-white text-kopiy-primary border border-kopiy-border' : 'bg-kopiy-danger-bg/70 text-kopiy-danger-text'}">
              ${escapeHtml(payment.badge)}
            </span>
          </div>
        </div>

        <div class="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div class="lg:col-span-6 flex flex-col gap-3">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-3 min-w-0">
                <div class="w-10 h-10 rounded-full bg-kopiy-warm text-kopiy-primary font-bold flex items-center justify-center shrink-0">${initial}</div>
                <div class="min-w-0">
                  <p class="text-sm font-bold text-kopiy-ink truncate">${safeName}</p>
                  <p class="text-xs text-kopiy-muted tabular-nums">${safePhone}</p>
                </div>
              </div>
              <a href="${waUrl}" target="_blank" rel="noopener noreferrer"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-kopiy-subtle border border-kopiy-border text-kopiy-accent-text hover:bg-kopiy-warm text-xs font-semibold transition-colors shrink-0">
                <span class="material-symbols-outlined text-[16px]">chat</span>
                WhatsApp
              </a>
            </div>

            <div class="flex items-start gap-2 bg-kopiy-canvas p-3 rounded-xl border border-kopiy-border/70">
              <span class="material-symbols-outlined text-kopiy-accent text-[18px] shrink-0 mt-0.5">location_on</span>
              <div class="text-xs">
                <span class="font-semibold text-kopiy-ink block mb-0.5">Alamat Pengiriman</span>
                <p class="text-kopiy-muted leading-relaxed">${safeAddress}</p>
              </div>
            </div>

            ${
              safeNote
                ? `<div class="flex items-start gap-2 bg-kopiy-subtle p-3 rounded-xl border border-kopiy-border/70">
                    <span class="material-symbols-outlined text-kopiy-accent text-[18px] shrink-0 mt-0.5">sticky_note_2</span>
                    <p class="text-xs text-kopiy-ink italic">"${safeNote}"</p>
                  </div>`
                : ''
            }
          </div>

          <div class="lg:col-span-6 flex flex-col justify-between bg-kopiy-canvas p-3.5 rounded-xl border border-kopiy-border/70">
            <div class="space-y-2">
              <div class="flex items-center justify-between text-xs font-label uppercase tracking-wider text-kopiy-muted">
                <span>Rincian Pesanan</span>
                <span>${order.items.length} Item</span>
              </div>
              ${itemsHtml}
            </div>
            <div class="mt-3 pt-3 border-t border-kopiy-border flex items-center justify-between">
              <span class="text-xs text-kopiy-muted">Termasuk Ongkir ${formatRupiah(order.shippingFee)}</span>
              <span class="text-lg font-extrabold text-kopiy-primary tabular-nums">${formatRupiah(order.total)}</span>
            </div>
          </div>
        </div>

        <div class="px-4 sm:px-5 py-3 bg-kopiy-subtle/70 border-t border-kopiy-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="flex flex-wrap items-center gap-2.5">
            <label class="inline-flex items-center gap-2 bg-white border border-kopiy-border px-3 py-2 rounded-lg text-xs font-medium text-kopiy-ink">
              <span class="material-symbols-outlined text-kopiy-accent text-[18px]">two_wheeler</span>
              <select data-role="courier-select" aria-label="Pilih kurir untuk ${safeId}" class="bg-transparent focus:outline-none cursor-pointer">
                ${courierOptions}
              </select>
            </label>
            <label class="inline-flex items-center gap-2 bg-white border border-kopiy-border px-3 py-2 rounded-lg text-xs font-medium text-kopiy-ink">
              <span class="material-symbols-outlined text-kopiy-muted text-[18px]">sync_alt</span>
              <select data-role="status-select" aria-label="Ubah status untuk ${safeId}" class="bg-transparent focus:outline-none cursor-pointer">
                ${statusOptions}
              </select>
            </label>
          </div>
          <button type="button" data-action="save-order" data-order-id="${safeId}"
            class="px-4 py-2.5 rounded-lg bg-kopiy-primary hover:bg-kopiy-primary-hover active:scale-[0.99] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all">
            <span class="material-symbols-outlined text-[17px]">done_all</span>
            Simpan Perubahan
          </button>
        </div>
      </article>
    `;
  }

  function renderAdminProductRow(product) {
    const safeId = escapeHtml(product.id);
    const safeName = escapeHtml(product.name);
    const safeCat = escapeHtml(product.category);
    const safeVariant = escapeHtml(product.variant);
    const safeNote = escapeHtml(product.variantNote);
    const safeDesc = escapeHtml(product.description);
    const safeImage = escapeHtml(product.image);
    const isAvail = Boolean(product.available);

    return `
      <article class="grid grid-cols-1 lg:grid-cols-12 items-center gap-3 lg:gap-4 px-4 sm:px-6 py-4 border-b border-kopiy-border last:border-b-0 ${isAvail ? 'bg-white hover:bg-kopiy-canvas/60' : 'bg-kopiy-subtle/40'} transition-colors" data-product-id="${safeId}">
        <div class="lg:col-span-5 flex items-center gap-3.5 min-w-0">
          <div class="w-14 h-14 rounded-xl overflow-hidden shrink-0 bg-kopiy-subtle border border-kopiy-border">
            <img src="${safeImage}" alt="${safeName}" loading="lazy"
              onerror="this.style.opacity='0.2'"
              class="w-full h-full object-cover ${isAvail ? '' : 'grayscale opacity-75'}">
          </div>
          <div class="min-w-0 space-y-1">
            <div class="flex items-center gap-2 flex-wrap">
              <h3 class="text-sm font-bold text-kopiy-primary truncate">${safeName}</h3>
              <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${isAvail ? 'bg-kopiy-warm text-kopiy-accent-text' : 'bg-kopiy-danger-bg text-kopiy-danger-text'}">
                ${isAvail ? safeCat : 'Habis'}
              </span>
            </div>
            <p class="text-xs text-kopiy-muted truncate">${safeDesc}</p>
          </div>
        </div>

        <div class="lg:col-span-3 flex flex-col">
          <span class="text-xs font-medium text-kopiy-ink">${safeVariant}</span>
          <span class="text-xs ${isAvail ? 'text-kopiy-muted' : 'text-kopiy-danger-text font-medium'}">${safeNote}</span>
        </div>

        <div class="lg:col-span-2 flex items-center justify-between lg:block">
          <span class="text-[11px] font-label uppercase tracking-wider text-kopiy-muted lg:hidden">Harga Jual</span>
          <span class="text-sm font-extrabold text-kopiy-primary tabular-nums">${formatRupiah(product.price)}</span>
        </div>

        <div class="lg:col-span-2 flex items-center justify-between lg:justify-end gap-3 pt-2 lg:pt-0 border-t border-kopiy-border/60 lg:border-t-0">
          <div class="flex items-center gap-2">
            <button type="button" role="switch" aria-checked="${isAvail}" aria-label="Status ketersediaan ${safeName}"
              data-action="toggle" data-product-id="${safeId}"
              class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors ${isAvail ? 'bg-kopiy-primary' : 'bg-[#D4C3BA]'}">
              <span class="pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform mt-0.5 ml-0.5 ${isAvail ? 'translate-x-5' : 'translate-x-0'}"></span>
            </button>
            <span class="text-xs font-semibold ${isAvail ? 'text-kopiy-ink' : 'text-kopiy-danger-text'}">${isAvail ? 'Tersedia' : 'Habis'}</span>
          </div>

          <div class="flex items-center gap-1.5">
            <button type="button" data-action="edit" data-product-id="${safeId}" title="Edit produk" aria-label="Edit ${safeName}"
              class="p-2 rounded-lg bg-kopiy-subtle border border-kopiy-border hover:bg-kopiy-warm text-kopiy-primary transition-colors">
              <span class="material-symbols-outlined text-[18px]">edit</span>
            </button>
            <button type="button" data-action="delete" data-product-id="${safeId}" title="Hapus produk" aria-label="Hapus ${safeName}"
              class="p-2 rounded-lg bg-white border border-kopiy-border hover:bg-kopiy-danger-bg hover:text-kopiy-danger-text text-kopiy-muted transition-colors">
              <span class="material-symbols-outlined text-[18px]">delete</span>
            </button>
          </div>
        </div>
      </article>
    `;
  }

  function renderEmptyState({ icon = 'coffee', title, description, actionHtml = '' }) {
    return `
      <div class="bg-kopiy-surface border border-kopiy-border rounded-2xl p-8 text-center flex flex-col items-center justify-center gap-2 shadow-soft">
        <div class="w-12 h-12 rounded-full bg-kopiy-subtle text-kopiy-accent flex items-center justify-center mb-1">
          <span class="material-symbols-outlined text-[26px]">${escapeHtml(icon)}</span>
        </div>
        <h3 class="text-base font-bold text-kopiy-primary">${escapeHtml(title)}</h3>
        <p class="text-xs sm:text-sm text-kopiy-muted max-w-sm">${escapeHtml(description)}</p>
        ${actionHtml ? `<div class="mt-3">${actionHtml}</div>` : ''}
      </div>
    `;
  }

  function showToast(message, type = 'success') {
    let toastEl = document.getElementById('kopiy-toast');
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.id = 'kopiy-toast';
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
      toastEl.className =
        'fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 rounded-xl shadow-float flex items-center gap-2 text-xs font-semibold transition-all duration-200 translate-y-4 opacity-0 pointer-events-none';
      document.body.appendChild(toastEl);
    }

    const styleClass =
      type === 'error'
        ? 'bg-kopiy-danger text-white'
        : 'bg-kopiy-primary text-white border border-kopiy-accent/40';
    const iconName = type === 'error' ? 'error' : 'check_circle';

    toastEl.className = `fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 rounded-xl shadow-float flex items-center gap-2 text-xs font-semibold transition-all duration-200 ${styleClass}`;
    toastEl.innerHTML = `
      <span class="material-symbols-outlined text-[18px] shrink-0">${iconName}</span>
      <span>${escapeHtml(message)}</span>
    `;

    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.add('translate-y-4', 'opacity-0', 'pointer-events-none');
    }, 2800);
  }

  export {
    renderStatusBadge,
    renderProductCard,
    renderOrderCard,
    renderAdminProductRow,
    renderEmptyState,
    showToast,
  };
