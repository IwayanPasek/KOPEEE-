# Kopi Y — Frontend Web App (MVP)

Aplikasi web pemesanan kopi (tampilan pembeli & panel operasional admin) berbasis **HTML5**, **Tailwind CSS (CDN)**, dan **Vanilla JavaScript ES6 Modules**.

---

## 1. Cara Menjalankan Proyek

Karena seluruh halaman memakai **ES6 Modules** (`<script type="module">`), browser akan memblokir pemuatan modul JS jika file dibuka langsung lewat `file://` (double-click file HTML) akibat kebijakan CORS browser.

Jalankan proyek melalui **local HTTP server** dari dalam folder `frontend-kopi-y/`:

### Opsi A — VS Code Live Server (Disarankan)
1. Buka folder `frontend-kopi-y` di VS Code.
2. Pastikan ekstensi **Live Server** (Ritwick Dey) terpasang.
3. Klik kanan `index.html` → pilih **Open with Live Server**.

### Opsi B — Node.js (`npx serve`)
```bash
cd frontend-kopi-y
npx serve .
```
Lalu buka URL yang tampil (misal `http://localhost:3000`).

### Opsi C — Python HTTP Server
```bash
cd frontend-kopi-y
python -m http.server 8080
```
Lalu buka `http://localhost:8080`.

---

## 2. Struktur Folder & Penjelasan Singkat

```text
frontend-kopi-y/
├── index.html                        # Katalog menu, filter, search, keranjang pembeli
├── checkout.html                     # Konfirmasi pesanan, form alamat, metode pembayaran
├── cek-pesanan.html                  # Pencarian status pesanan via Order ID (#KY-XXXX)
├── live-tracking.html                # Tracking progres pesanan & info kurir real-time
├── admin/
│   ├── login.html                    # Login panel admin
│   ├── dashboard.html                # Manajemen pesanan aktif, status, & assign kurir
│   └── menu.html                     # Manajemen daftar menu, harga, & stok (Tersedia/Habis)
└── assets/
    ├── css/app.css                   # Styling tambahan minimal, focus ring, tabular-nums
    └── js/
        ├── tailwind-config.js        # Token desain Artisan Roast (warna kopiy-*, font, shadow)
        ├── services/api.js           # Satu-satunya layer data (localStorage -> siap ganti REST API)
        ├── utils/
        │   ├── formatters.js         # formatRupiah, escapeHtml, normalizeOrderId, validator form
        │   └── components.js         # Komponen UI reusable (card produk, card order, badge, toast)
        └── pages/
            ├── catalog.js            # Controller index.html
            ├── checkout.js           # Controller checkout.html
            ├── lookup.js             # Controller cek-pesanan.html
            ├── tracking.js           # Controller live-tracking.html
            ├── admin-login.js        # Controller admin/login.html
            ├── admin-orders.js       # Controller admin/dashboard.html
            └── admin-menu.js         # Controller admin/menu.html
```

---

## 3. Panduan Reset Data

### Contoh Order ID Bawaan (Seed Data)
- `1024` (`#KY-1024`) — Dalam Pengantaran (Bli Wayan)
- `1025` (`#KY-1025`) — Pesanan Diterima (COD)
- `1026` (`#KY-1026`) — Sedang Diseduh
- `1023` (`#KY-1023`) — Pesanan Selesai

### Sinkronisasi Antar-Tab
Coba buka `index.html` / `live-tracking.html` di satu tab dan `admin/dashboard.html` / `admin/menu.html` di tab lain (pada origin `localhost` yang sama). Perubahan stok atau status pesanan di Admin otomatis memperbarui tampilan Pembeli lewat event `storage`.

### Cara Reset Data Dummy `localStorage`
Jika ingin mengulang simulasi ke data awal:
1. Buka **DevTools** (`F12`) → tab **Console**.
2. Jalankan perintah berikut:
   ```js
   localStorage.clear();
   sessionStorage.clear();
   location.reload();
   ```
   *(Atau hapus key berawalan `kopiy_*` melalui tab **Application → Local Storage**).*

---

## 4. Panduan Integrasi Backend (Untuk Tim Backend)

Seluruh akses data terpusat di **`assets/js/services/api.js`**. Komponen UI dan controller halaman tidak pernah mengakses `localStorage` secara langsung. Untuk berpindah ke backend nyata, ganti implementasi fungsi `async` yang bertanda `// TODO: [BACKEND]` dengan `fetch()`.

### Daftar Fungsi `async` di `assets/js/services/api.js`

| Fungsi | Target Endpoint | Keterangan |
| --- | --- | --- |
| `getProducts({ category, query })` | `GET /api/products?category=&query=` | Ambil katalog menu (opsional filter kategori & pencarian) |
| `createProduct(payload)` | `POST /api/products` | Tambah menu baru dari Admin |
| `updateProduct(productId, patch)` | `PATCH /api/products/:id` | Ubah nama, kategori, harga, varian, atau status |
| `toggleProductAvailability(productId)` | `PATCH /api/products/:id/availability` | Toggle cepat status `available` (`true` / `false`) |
| `deleteProduct(productId)` | `DELETE /api/products/:id` | Hapus produk dari katalog |
| `getCart()` | *Client / `GET /api/cart`* | Ambil item keranjang aktif yang sinkron dengan harga terbaru |
| `updateCartItem(productId, delta, note)` | *Client / `PATCH /api/cart`* | Tambah/kurangi qty item (`delta`: `+1` / `-1`) |
| `clearCart()` | *Client / `DELETE /api/cart`* | Kosongkan keranjang setelah checkout sukses |
| `getOrders({ status, query })` | `GET /api/orders?status=&query=` | Ambil daftar pesanan untuk Dashboard Admin |
| `getOrderById(rawOrderId)` | `GET /api/orders/:id` | Cari detail 1 pesanan berdasarkan ID (mis. `KY-1024`) |
| `createOrder(payload)` | `POST /api/orders` | Buat pesanan baru saat pembeli klik **Pesan Sekarang** |
| `updateOrder(orderId, { status, courierId })` | `PATCH /api/orders/:id` | Perbarui status pesanan & penugasan kurir dari Admin |
| `loginAdmin({ identifier, password, remember })` | `POST /api/auth/login` | Autentikasi admin (disarankan JWT / HTTP-only cookie) |

---

### Kontrak Payload & Response JSON yang Diharapkan UI

#### 1. Product (`GET /api/products`, `POST /api/products`, `PATCH /api/products/:id`)

**Request `POST /api/products`:**
```json
{
  "name": "Es Kopi Susu Gula Aren",
  "category": "Espresso Based",
  "variant": "Reguler 250ml",
  "variantNote": "Normal Ice • Gula Aren Organik",
  "description": "Espresso blend, susu segar, dan gula aren organik cair.",
  "price": 18000,
  "available": true
}
```

**Response Item Product:**
```json
{
  "id": "prod-1",
  "name": "Es Kopi Susu Gula Aren",
  "category": "Espresso Based",
  "variant": "Reguler 250ml",
  "variantNote": "Normal Ice • Gula Aren Organik",
  "description": "Espresso blend, susu segar, dan gula aren organik cair.",
  "price": 18000,
  "badge": "Best Seller",
  "tag": "Dingin",
  "available": true,
  "image": "https://..."
}
```
> Nilai `category` yang dikenali filter UI: `"Espresso Based"`, `"Cold Brew"`, `"Manual Brew"`, `"Non-Coffee"`.

---

#### 2. Create Order (`POST /api/orders`)

**Request Body:**
```json
{
  "customerName": "Semara",
  "customerPhone": "081234567890",
  "address": "Jl. Raya Puputan No. 86, Renon, Denpasar Timur",
  "note": "Titip di meja pos satpam",
  "paymentMethod": "qris",
  "items": [
    {
      "productId": "prod-1",
      "name": "Es Kopi Susu Gula Aren",
      "qty": 1,
      "price": 18000,
      "note": "Reguler 250ml"
    }
  ]
}
```
> Nilai `paymentMethod`: `"qris"` | `"va"` | `"cod"`.

**Response Order (`GET /api/orders`, `GET /api/orders/:id`, `POST /api/orders`, `PATCH /api/orders/:id`):**
```json
{
  "id": "KY-1024",
  "customerName": "Semara",
  "customerPhone": "081234567890",
  "address": "Jl. Raya Puputan No. 86, Renon, Denpasar Timur",
  "note": "Titip di meja pos satpam",
  "paymentMethod": "qris",
  "status": "delivery",
  "courierId": "wayan",
  "createdAt": "14:10",
  "timeline": {
    "received": "14:10",
    "brewing": "14:15",
    "delivery": "14:22",
    "completed": null
  },
  "items": [
    {
      "productId": "prod-1",
      "name": "Es Kopi Susu Gula Aren",
      "qty": 1,
      "price": 18000,
      "note": "Reguler 250ml"
    }
  ],
  "shippingFee": 8000,
  "subtotal": 18000,
  "total": 26000
}
```
> Nilai `status` yang dipakai oleh badge, filter Admin, dan stepper Live Tracking: `"received"` | `"brewing"` | `"delivery"` | `"completed"`.

---

#### 3. Update Order Admin (`PATCH /api/orders/:id`)

**Request Body:**
```json
{
  "status": "delivery",
  "courierId": "wayan"
}
```
**Response:** Mengembalikan objek Order terbaru lengkap dengan field `timeline` yang sudah diperbarui.
