import { normalizeOrderId } from '../utils/formatters.js';

const API_BASE = '/api';

const STORAGE_KEYS = {
  PRODUCTS: 'kopiy_products_v1',
  ORDERS: 'kopiy_orders_v1',
  CART: 'kopiy_cart_v1',
  LAST_ORDER: 'kopiy_last_order_id_v1',
  ADMIN_SESSION: 'kopiy_admin_auth_v1',
};

const SHIPPING_FEE = 0;
const STORE_CS_PHONE = '081234567890';

const COURIERS = [
  { id: 'wayan', name: 'Bli Wayan', vehicle: 'Honda Vario Hitam', plate: 'DK 4821 XX', phone: '081234567891' },
  { id: 'kadek', name: 'Bli Kadek', vehicle: 'Yamaha NMAX Putih', plate: 'DK 6190 AB', phone: '081234567892' },
  { id: 'pickup', name: 'Ambil di Kedai', vehicle: 'Pickup Counter Kopi Y', plate: 'Outlet Denpasar', phone: STORE_CS_PHONE },
];

const STATUS_TO_FRONTEND = {
  'Pesanan Diterima': 'received',
  'Sedang Disiapkan': 'brewing',
  'Dalam Pengantaran': 'delivery',
  'Pesanan Selesai': 'completed',
};

const STATUS_TO_BACKEND = {
  received: 'Pesanan Diterima',
  brewing: 'Sedang Disiapkan',
  delivery: 'Dalam Pengantaran',
  completed: 'Pesanan Selesai',
};

const PAYMENT_TO_FRONTEND = {
  QRIS: 'qris',
  'Transfer Bank': 'va',
  COD: 'cod',
};

let cachedCategories = null;
let cachedDeliveryAreas = null;

function readStore(key, fallback) {
  try {
    const raw = globalThis.localStorage?.getItem(key);
    if (!raw) return JSON.parse(JSON.stringify(fallback));
    return JSON.parse(raw);
  } catch {
    return JSON.parse(JSON.stringify(fallback));
  }
}

function writeStore(key, data) {
  try {
    globalThis.localStorage?.setItem(key, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors in restricted private mode
  }
}

function getAdminSession() {
  try {
    const raw =
      globalThis.sessionStorage?.getItem(STORAGE_KEYS.ADMIN_SESSION) ||
      globalThis.localStorage?.getItem(STORAGE_KEYS.ADMIN_SESSION);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

async function apiRequest(path, { method = 'GET', body, auth = false } = {}) {
  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (auth) {
    const session = getAdminSession();
    if (session?.token) {
      headers.Authorization = `Bearer ${session.token}`;
    }
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const payload = await res.json().catch(() => ({}));

  if (res.status === 401 && auth) {
    logoutAdmin();
    if (globalThis.location?.pathname?.includes('/admin/')) {
      globalThis.location.replace('./login.html');
    }
  }

  if (!res.ok) {
    throw new Error(payload?.message || `Permintaan gagal (${res.status})`);
  }

  return payload;
}

function formatWitaTime(dateValue) {
  if (!dateValue) return null;
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Makassar',
  }).format(date);
}

function normalizeProduct(item) {
  const available =
    item.available !== undefined
      ? Boolean(item.available)
      : Boolean(item.is_available) && Number(item.stok ?? 1) > 0;

  return {
    id: String(item.id ?? item.product_id),
    product_id: Number(item.product_id ?? item.id),
    category_id: Number(item.category_id) || null,
    name: item.name ?? item.nama_produk ?? '',
    category: item.category ?? item.nama_kategori ?? '',
    variant: item.variant ?? item.varian ?? 'Regular',
    variantNote: item.variantNote ?? '',
    description: item.description ?? item.deskripsi ?? '',
    price: Number(item.price ?? item.harga) || 0,
    stok: Number(item.stok) || 0,
    badge: item.badge ?? '',
    tag: item.tag ?? item.category ?? item.nama_kategori ?? '',
    available,
    image: item.image ?? item.foto_url ?? '',
  };
}

function extractCourierIdFromLogs(logs = []) {
  for (let i = logs.length - 1; i >= 0; i -= 1) {
    const match = String(logs[i]?.catatan || '').match(/\[courier:([a-z0-9_-]+)\]/i);
    if (match) return match[1];
  }
  return '';
}

function buildTimeline(logs = [], createdAtRaw = null) {
  const timeline = {
    received: formatWitaTime(createdAtRaw),
    brewing: null,
    delivery: null,
    completed: null,
  };

  for (const log of logs) {
    const key = STATUS_TO_FRONTEND[log.status];
    if (key && !timeline[key]) {
      timeline[key] = formatWitaTime(log.waktu_perubahan) || timeline[key];
    }
  }

  return timeline;
}

function normalizeOrder(raw) {
  const logs = Array.isArray(raw.riwayat_status) ? raw.riwayat_status : [];
  const backendStatus = raw.status_saat_ini ?? raw.status ?? 'Pesanan Diterima';
  const status = STATUS_TO_FRONTEND[backendStatus] ?? backendStatus ?? 'received';
  const paymentRaw = raw.metode_pembayaran ?? raw.paymentMethod ?? 'COD';
  const paymentMethod = PAYMENT_TO_FRONTEND[paymentRaw] ?? String(paymentRaw).toLowerCase();

  return {
    id: String(raw.order_id ?? raw.id),
    customerName: raw.nama_pemesan ?? raw.customerName ?? '',
    customerPhone: raw.no_whatsapp ?? raw.customerPhone ?? '',
    address: raw.alamat_lengkap ?? raw.address ?? '',
    note: raw.note ?? '',
    paymentMethod,
    status,
    courierId: raw.courierId ?? extractCourierIdFromLogs(logs),
    createdAt: formatWitaTime(raw.created_at) || '--:--',
    timeline: raw.timeline ?? buildTimeline(logs, raw.created_at),
    items: (raw.items || []).map((i) => ({
      productId: String(i.product_id ?? i.productId),
      name: i.nama_produk ?? i.name ?? '',
      qty: Number(i.jumlah ?? i.qty) || 1,
      price: Number(i.harga_satuan ?? i.price) || 0,
      note: i.varian ?? i.note ?? '',
    })),
    shippingFee: Number(raw.tarif_antar ?? raw.shippingFee ?? 0) || 0,
    subtotal: Number(raw.subtotal) || 0,
    total: Number(raw.total_bayar ?? raw.total ?? 0) || 0,
  };
}

async function getCategories() {
  if (cachedCategories) return cachedCategories;
  const res = await apiRequest('/categories');
  cachedCategories = res.data || [];
  return cachedCategories;
}

async function resolveCategoryId(categoryName) {
  if (!categoryName || categoryName === 'all') return null;
  if (/^\d+$/.test(String(categoryName))) return Number(categoryName);
  const categories = await getCategories();
  const match = categories.find(
    (c) => String(c.nama_kategori).toLowerCase() === String(categoryName).trim().toLowerCase()
  );
  return match ? Number(match.category_id) : null;
}

async function getShippingFee() {
  try {
    if (!cachedDeliveryAreas) {
      const res = await apiRequest('/delivery-areas');
      cachedDeliveryAreas = res.data || [];
    }
    if (cachedDeliveryAreas.length === 0) return SHIPPING_FEE;
    return Number(cachedDeliveryAreas[0].tarif_antar) || 0;
  } catch {
    return SHIPPING_FEE;
  }
}

function getCouriers() {
  return COURIERS;
}

function getCourierById(courierId) {
  return COURIERS.find((c) => c.id === courierId) ?? null;
}

// =========================================================
// PRODUCTS CRUD
// =========================================================

async function getProducts({ category = 'all', query = '' } = {}) {
  const params = new URLSearchParams();
  if (category && category !== 'all') {
    const categoryId = await resolveCategoryId(category);
    if (categoryId) {
      params.set('category_id', String(categoryId));
    }
  }
  if (query && String(query).trim() !== '') {
    params.set('q', String(query).trim());
  }

  const qs = params.toString();
  const res = await apiRequest(`/products${qs ? `?${qs}` : ''}`);
  return (res.data || []).map(normalizeProduct);
}

async function createProduct(payload) {
  const categoryId = payload.category_id ?? (await resolveCategoryId(payload.category));
  const isAvailable = payload.available !== false;
  const res = await apiRequest('/products', {
    method: 'POST',
    auth: true,
    body: {
      category_id: categoryId,
      nama_produk: payload.name.trim(),
      deskripsi: payload.description?.trim() || null,
      varian: payload.variant.trim(),
      foto_url: payload.image?.trim() || null,
      harga: Number(payload.price),
      stok: isAvailable ? 100 : 0,
      is_available: isAvailable ? 1 : 0,
    },
  });
  return normalizeProduct(res.data || {});
}

async function updateProduct(productId, patch) {
  const body = {};
  if (patch.category_id !== undefined) {
    body.category_id = patch.category_id;
  } else if (patch.category !== undefined) {
    body.category_id = await resolveCategoryId(patch.category);
  }
  if (patch.name !== undefined) body.nama_produk = patch.name.trim();
  if (patch.description !== undefined) body.deskripsi = patch.description.trim();
  if (patch.variant !== undefined) body.varian = patch.variant.trim();
  if (patch.image !== undefined) body.foto_url = patch.image.trim() || null;
  if (patch.price !== undefined) body.harga = Number(patch.price);
  if (patch.available !== undefined) {
    body.is_available = patch.available ? 1 : 0;
    body.stok = patch.available ? 100 : 0;
  }

  const res = await apiRequest(`/products/${encodeURIComponent(productId)}`, {
    method: 'PATCH',
    auth: true,
    body,
  });
  return normalizeProduct({ id: productId, ...patch, ...(res.data || {}) });
}

async function toggleProductAvailability(productId) {
  const products = await getProducts();
  const target = products.find((p) => String(p.id) === String(productId));
  if (!target) throw new Error('Produk tidak ditemukan.');
  const nextAvailable = !target.available;
  return updateProduct(productId, { available: nextAvailable });
}

async function deleteProduct(productId) {
  await apiRequest(`/products/${encodeURIComponent(productId)}`, {
    method: 'DELETE',
    auth: true,
  });
  return true;
}

// =========================================================
// CART CRUD (CLIENT SESSION / CHECKOUT FLOW)
// =========================================================

async function getCart() {
  const cart = readStore(STORAGE_KEYS.CART, []);
  if (cart.length === 0) return [];

  const products = await getProducts();
  return cart
    .map((entry) => {
      const product = products.find((p) => String(p.id) === String(entry.productId));
      if (!product || !product.available) return null;
      return {
        productId: String(product.id),
        name: product.name,
        price: product.price,
        image: product.image,
        variant: product.variant,
        qty: Math.max(1, Number(entry.qty) || 1),
        note: entry.note ?? '',
      };
    })
    .filter(Boolean);
}

async function updateCartItem(productId, delta, note) {
  const cart = readStore(STORAGE_KEYS.CART, []);
  const targetId = String(productId);
  const idx = cart.findIndex((item) => String(item.productId) === targetId);

  if (idx === -1 && delta > 0) {
    cart.push({ productId: targetId, qty: delta, note: note ?? '' });
  } else if (idx !== -1) {
    const nextQty = cart[idx].qty + delta;
    if (nextQty <= 0) {
      cart.splice(idx, 1);
    } else {
      cart[idx].qty = nextQty;
      if (note !== undefined) cart[idx].note = note;
    }
  }

  writeStore(STORAGE_KEYS.CART, cart);
  return getCart();
}

async function clearCart() {
  writeStore(STORAGE_KEYS.CART, []);
  return [];
}

// =========================================================
// ORDERS CRUD
// =========================================================

async function getOrders({ status = 'all', query = '' } = {}) {
  const params = new URLSearchParams();
  if (status && status !== 'all') {
    params.set('status', STATUS_TO_BACKEND[status] || status);
  }
  if (query && String(query).trim() !== '') {
    params.set('q', String(query).trim());
  }

  const qs = params.toString();
  const res = await apiRequest(`/orders${qs ? `?${qs}` : ''}`, { auth: true });
  return (res.data || []).map(normalizeOrder);
}

async function getOrderById(rawOrderId) {
  const normalized = normalizeOrderId(rawOrderId);
  if (!normalized) return null;
  try {
    const res = await apiRequest(`/orders/${encodeURIComponent(normalized)}`);
    return res.data ? normalizeOrder(res.data) : null;
  } catch (err) {
    if (err.message.toLowerCase().includes('tidak ditemukan')) {
      return null;
    }
    throw err;
  }
}

async function createOrder({ customerName, customerPhone, address, note = '', paymentMethod = 'qris', items }) {
  if (!items || items.length === 0) {
    throw new Error('Keranjang belanja masih kosong.');
  }

  const res = await apiRequest('/orders', {
    method: 'POST',
    body: {
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      address: address.trim(),
      note: note.trim(),
      paymentMethod,
      items: items.map((i) => ({
        productId: i.productId,
        qty: i.qty,
      })),
    },
  });

  const created = normalizeOrder(res.data || {});
  setLastBuyerOrderId(created.id);
  await clearCart();
  return created;
}

async function updateOrder(orderId, { status, courierId }) {
  const backendStatus = STATUS_TO_BACKEND[status] || status;
  const res = await apiRequest(`/orders/${encodeURIComponent(orderId)}/status`, {
    method: 'PATCH',
    auth: true,
    body: {
      status: backendStatus,
      courierId: courierId || undefined,
    },
  });
  return normalizeOrder(res.data || {});
}

function getLastBuyerOrderId() {
  try {
    return globalThis.localStorage?.getItem(STORAGE_KEYS.LAST_ORDER) || '';
  } catch {
    return '';
  }
}

function setLastBuyerOrderId(orderId) {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEYS.LAST_ORDER, orderId);
  } catch {
    // Ignore
  }
}

// =========================================================
// ADMIN AUTH (JWT SESSION)
// =========================================================

async function loginAdmin({ identifier, password, remember }) {
  const cleanId = String(identifier ?? '').trim();
  const cleanPwd = String(password ?? '').trim();

  if (!cleanId || cleanPwd.length < 4) {
    throw new Error('Masukkan username dan password minimal 4 karakter.');
  }

  const res = await apiRequest('/auth/login', {
    method: 'POST',
    body: {
      username: cleanId,
      password: cleanPwd,
    },
  });

  const { token, admin } = res.data || {};
  if (!token) {
    throw new Error('Token autentikasi tidak diterima dari server.');
  }

  const sessionPayload = JSON.stringify({
    token,
    user: admin?.nama || admin?.username || 'Admin Kopi Y',
    username: admin?.username || cleanId,
    loggedInAt: Date.now(),
  });

  try {
    globalThis.sessionStorage?.setItem(STORAGE_KEYS.ADMIN_SESSION, sessionPayload);
    if (remember) {
      globalThis.localStorage?.setItem(STORAGE_KEYS.ADMIN_SESSION, sessionPayload);
    }
  } catch {
    // Ignore
  }
  return true;
}

function isAdminAuthenticated() {
  const session = getAdminSession();
  return Boolean(session?.token);
}

function logoutAdmin() {
  try {
    globalThis.sessionStorage?.removeItem(STORAGE_KEYS.ADMIN_SESSION);
    globalThis.localStorage?.removeItem(STORAGE_KEYS.ADMIN_SESSION);
  } catch {
    // Ignore
  }
}

export {
  STORAGE_KEYS,
  SHIPPING_FEE,
  STORE_CS_PHONE,
  getShippingFee,
  getCouriers,
  getCourierById,
  getProducts,
  createProduct,
  updateProduct,
  toggleProductAvailability,
  deleteProduct,
  getCart,
  updateCartItem,
  clearCart,
  getOrders,
  getOrderById,
  createOrder,
  updateOrder,
  getLastBuyerOrderId,
  setLastBuyerOrderId,
  loginAdmin,
  isAdminAuthenticated,
  logoutAdmin,
};
