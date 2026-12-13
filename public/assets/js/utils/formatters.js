  export const STATUS_META = {
    received: {
      key: 'received',
      label: 'Pesanan Diterima',
      shortLabel: 'Diterima',
      progress: 25,
      badgeClass: 'bg-kopiy-warm text-kopiy-accent-text border border-kopiy-accent/25',
      headline: 'Pesananmu Sudah Diterima',
      eta: 'Menunggu konfirmasi barista (~15–20 mnt)',
    },
    brewing: {
      key: 'brewing',
      label: 'Sedang Diseduh',
      shortLabel: 'Diseduh',
      progress: 55,
      badgeClass: 'bg-kopiy-primary text-white',
      headline: 'Barista Sedang Meracik Kopimu',
      eta: 'Estimasi siap antar: 10–15 menit',
    },
    delivery: {
      key: 'delivery',
      label: 'Dalam Pengantaran',
      shortLabel: 'Diantar',
      progress: 80,
      badgeClass: 'bg-kopiy-accent text-white',
      headline: 'Pesanan Sedang Dalam Perjalanan',
      eta: 'Estimasi tiba: 10–15 menit lagi',
    },
    completed: {
      key: 'completed',
      label: 'Pesanan Selesai',
      shortLabel: 'Selesai',
      progress: 100,
      badgeClass: 'bg-emerald-100 text-emerald-900 border border-emerald-200',
      headline: 'Pesanan Telah Tiba & Selesai',
      eta: 'Terima kasih sudah memesan di Kopi Y',
    },
  };

  const PAYMENT_META = {
    qris: { label: 'QRIS', badge: 'Lunas • QRIS', isPaid: true },
    va: { label: 'Transfer Bank', badge: 'Lunas • Transfer Bank', isPaid: true },
    cod: { label: 'Bayar di Tempat (COD)', badge: 'Bayar di Tempat (COD)', isPaid: false },
  };

  function formatRupiah(amount) {
    const num = Math.max(0, Math.round(Number(amount) || 0));
    return `Rp ${num.toLocaleString('id-ID')}`;
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeOrderId(raw) {
    const cleaned = String(raw ?? '').trim().toUpperCase().replace(/^#/, '');
    if (!cleaned) return '';
    return cleaned.startsWith('KY-') ? cleaned : `KY-${cleaned}`;
  }

  function formatCurrentWita() {
    return new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date());
  }

  function normalizeWaPhone(phone) {
    const digits = String(phone ?? '').replace(/\D/g, '');
    if (!digits) return '';
    if (digits.startsWith('0')) return `62${digits.slice(1)}`;
    if (digits.startsWith('62')) return digits;
    return `62${digits}`;
  }

  function formatWaHref(phone, message = '') {
    const normalized = normalizeWaPhone(phone);
    if (!normalized) return 'https://wa.me/6281234567890';
    const query = message ? `?text=${encodeURIComponent(message)}` : '';
    return `https://wa.me/${normalized}${query}`;
  }

  function validateOrderForm({ name, phone, address }) {
    const errors = {};
    const cleanName = String(name ?? '').trim();
    const cleanDigits = String(phone ?? '').replace(/\D/g, '');
    const cleanAddress = String(address ?? '').trim();

    if (cleanName.length < 2) {
      errors.name = 'Masukkan nama penerima minimal 2 karakter.';
    }
    if (cleanDigits.length < 9 || cleanDigits.length > 14 || !/^(08|628|8)/.test(cleanDigits)) {
      errors.phone = 'Masukkan nomor WhatsApp aktif yang valid (contoh: 081234567890).';
    }
    if (cleanAddress.length < 10) {
      errors.address = 'Masukkan alamat pengantaran beserta patokan minimal 10 karakter.';
    }

    return {
      valid: Object.keys(errors).length === 0,
      errors,
    };
  }

  function isValidProductImageUrl(rawUrl) {
    const value = String(rawUrl ?? '').trim();
    if (!value) return true;
    if (value.length > 255) return false;
    if (value.startsWith('/') && !value.startsWith('//')) return true;
    try {
      const parsed = new URL(value);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }

  function validateProductForm({ name, category, price, variant, image }) {
    const errors = {};
    const cleanName = String(name ?? '').trim();
    const cleanCategory = String(category ?? '').trim();
    const numericPrice = Number(price);
    const cleanVariant = String(variant ?? '').trim();
    const cleanImage = String(image ?? '').trim();

    if (cleanName.length < 2) {
      errors.name = 'Nama produk minimal 2 karakter.';
    }
    if (!cleanCategory) {
      errors.category = 'Pilih kategori produk.';
    }
    if (!Number.isFinite(numericPrice) || numericPrice < 1000) {
      errors.price = 'Harga jual minimal Rp 1.000.';
    }
    if (cleanVariant.length < 2) {
      errors.variant = 'Isi ukuran atau varian produk.';
    }
    if (cleanImage.length > 255) {
      errors.image = 'URL gambar maksimal 255 karakter.';
    } else if (!isValidProductImageUrl(cleanImage)) {
      errors.image = 'Gunakan URL http(s):// yang valid atau path lokal diawali /.';
    }

    return {
      valid: Object.keys(errors).length === 0,
      errors,
    };
  }

  export {
    PAYMENT_META,
    formatRupiah,
    escapeHtml,
    normalizeOrderId,
    formatCurrentWita,
    normalizeWaPhone,
    formatWaHref,
    validateOrderForm,
    validateProductForm,
  };
