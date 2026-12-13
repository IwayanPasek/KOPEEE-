# Kopi Y — Fullstack Coffee Ordering & Tracking Web App

Aplikasi web pemesanan kopi dan pelacakan pesanan (*live tracking*) secara *real-time* untuk kedai **Kopi Y**, lengkap dengan etalase pembeli dan workspace operasional admin.

---

## Fitur Utama

### 1. Etalase Pembeli (`public/`)
- **Katalog Menu (`index.html`)**: Penelusuran menu kopi & non-kopi, filter kategori, pencarian produk, status ketersediaan (`Tersedia` / `Habis`), dan keranjang belanja.
- **Checkout (`checkout.html`)**: Pengisian data pemesan (nama, WhatsApp, alamat, area pengantaran/ongkir, catatan) serta pemilihan metode pembayaran (`QRIS`, `Transfer Bank`, `COD`).
- **Cek & Lacak Pesanan (`cek-pesanan.html`, `live-tracking.html`)**: Pencarian pesanan berdasarkan Order ID (`KY-...`) dan pelacakan progres status pesanan (`Pesanan Diterima` → `Sedang Disiapkan` → `Dalam Pengantaran` → `Pesanan Selesai`) beserta riwayat log waktu.

### 2. Admin Workspace (`public/admin/`)
- **Autentikasi Admin (`admin/login.html`)**: Login berbasis JWT (`jsonwebtoken`) dengan verifikasi hash password `bcryptjs`.
- **Manajemen Pesanan (`admin/dashboard.html`)**: Daftar pesanan aktif, pembaruan status pesanan, dan penugasan kurir.
- **Kelola Menu & Stok (`admin/menu.html`)**: Tambah, edit (nama, kategori, harga, varian, status ketersediaan, catatan varian, deskripsi, serta URL gambar + *live preview*), toggle cepat ketersediaan, dan hapus produk.

---

## Tech Stack

- **Runtime**: Node.js `>= 20` (CommonJS)
- **Backend**: Express 5 (`express`, `cors`, `dotenv`)
- **Database**: MySQL / TiDB Cloud (`mysql2`)
- **Autentikasi**: `jsonwebtoken` + `bcryptjs`
- **Frontend**: HTML5, Tailwind CSS (CDN), Vanilla JavaScript ES6 Modules
- **Deployment**: Vercel Serverless (`api/index.js`, `vercel.json`)

---

## Struktur Direktori

```text
Kopi Y/
├── api/
│   └── index.js                      # Entrypoint Vercel Serverless Function (mengekspor Express app)
├── backend/
│   ├── app.js                        # Konfigurasi Express, CORS, JSON parser, error handler
│   ├── config/
│   │   └── database.js               # Pool koneksi MySQL2 / TiDB (mendukung SSL)
│   ├── controllers/                  # Handler endpoint publik & admin
│   ├── middleware/
│   │   └── authMiddleware.js         # Verifikasi Bearer JWT token admin
│   ├── models/                       # Query builder & akses tabel MySQL/TiDB
│   └── routes/
│       └── api.js                    # Definisi seluruh route /api/*
├── public/
│   ├── index.html                    # Halaman katalog pembeli
│   ├── checkout.html                 # Halaman checkout pesanan
│   ├── cek-pesanan.html              # Halaman cari pesanan
│   ├── live-tracking.html            # Halaman live tracking pesanan
│   ├── admin/
│   │   ├── login.html                # Halaman login admin
│   │   ├── dashboard.html            # Workspace manajemen pesanan admin
│   │   └── menu.html                 # Workspace kelola menu & gambar produk
│   └── assets/
│       ├── css/app.css
│       └── js/                       # ES6 modules (services/api.js, utils/, pages/)
├── db_kopi_order_tidb.sql            # Skema database & seed data awal
├── server.js                         # Server lokal (menjalankan static public/ + backend API)
├── vercel.json                       # Konfigurasi region, maxDuration, dan rewrite /api/*
├── .env.example                      # Contoh variabel lingkungan
└── package.json
```

---

## Skema Database (`db_kopi_order_tidb.sql`)

Skema `db_kopi_order` terdiri dari 7 tabel utama:
1. `admin` — Akun admin (`admin_id`, `username`, `password_hash`, `nama`).
2. `category` — Kategori menu (`category_id`, `nama_kategori`).
3. `product` — Daftar produk (`product_id`, `category_id`, `nama_produk`, `deskripsi`, `varian`, `foto_url`, `harga`, `stok`, `is_available`).
4. `delivery_area` — Zona pengantaran & tarif ongkir (`area_id`, `nama_area`, `tarif_antar`).
5. `orders` — Header pesanan (`order_id`, `area_id`, `nama_pemesan`, `no_whatsapp`, `alamat_lengkap`, `metode_pembayaran`, `subtotal`, `tarif_antar`, `total_bayar`, `status_saat_ini`).
6. `order_item` — Detail item pada setiap pesanan (`order_item_id`, `order_id`, `product_id`, `jumlah`, `harga_satuan`, `subtotal_item`).
7. `order_status_log` — Riwayat perubahan status pesanan oleh admin (`log_id`, `order_id`, `admin_id`, `status`, `waktu_perubahan`, `catatan`).

---

## Ringkasan Endpoint API (`/api`)

| Akses | Method & Path | Keterangan |
| --- | --- | --- |
| Publik | `GET /api/health` | Cek status API & koneksi database |
| Publik | `GET /api/categories` | Daftar kategori produk |
| Publik | `GET /api/products` | Daftar produk (mendukung query filter `category_id`, `q`) |
| Publik | `GET /api/products/:id` | Detail produk |
| Publik | `GET /api/delivery-areas` | Daftar area pengantaran & ongkir |
| Publik | `POST /api/orders` | Buat pesanan baru |
| Publik | `GET /api/orders/:orderId` | Lacak status & riwayat pesanan |
| Publik | `POST /api/auth/login` | Login admin (mengembalikan JWT) |
| Admin (JWT) | `GET /api/auth/me` | Profil admin yang sedang login |
| Admin (JWT) | `GET /api/orders` | Daftar seluruh pesanan untuk dashboard admin |
| Admin (JWT) | `PATCH /api/orders/:orderId/status` | Perbarui status pesanan & catatan kurir |
| Admin (JWT) | `POST / PATCH / DELETE /api/categories` | CRUD kategori |
| Admin (JWT) | `POST / PUT / PATCH / DELETE /api/products` | CRUD produk (termasuk `foto_url` / `image`) |
| Admin (JWT) | `POST / PATCH / DELETE /api/delivery-areas` | CRUD area pengantaran |

---

## Menjalankan Secara Lokal

1. **Install dependensi**:
   ```bash
   npm install
   ```

2. **Siapkan environment variable**:
   Salin `.env.example` menjadi `.env` lalu isi konfigurasi database & `JWT_SECRET`:
   ```env
   PORT=3000
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=
   DB_NAME=db_kopi_order
   DB_SSL=false
   JWT_SECRET=ganti_dengan_secret_yang_aman
   ```
   *(Untuk TiDB Cloud Serverless, gunakan port `4000` dan `DB_SSL=true`.)*

3. **Import skema database**:
   Jalankan `db_kopi_order_tidb.sql` pada MySQL lokal atau TiDB Cloud SQL Editor.

4. **Tambahkan akun admin (bisa lebih dari 1 sekaligus)**:
   Salin `admins.local.example.json` menjadi `admins.local.json` (sudah diabaikan `.gitignore`), isi daftar akun admin, lalu jalankan:
   ```bash
   npm run admin:add
   ```
   Atau langsung melalui argumen CLI:
   ```bash
   npm run admin:add -- --admin "admin1:PasswordKuat1!:Admin Utama" --admin "admin2:PasswordKuat2!:Barista Shift"
   ```
   *(Tambahkan `--update-existing` jika ingin memperbarui password/nama admin yang username-nya sudah terdaftar. Anda juga dapat mencatat kredensial lokal di `admin-credentials.local.md`.)*

5. **Jalankan server**:
   ```bash
   npm run dev
   ```
   Buka `http://localhost:3000` untuk etalase pembeli dan `http://localhost:3000/admin/login.html` untuk panel admin.

---

## Deploy ke Vercel

1. Pastikan seluruh Environment Variables (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_SSL`, `JWT_SECRET`) sudah diatur di project Vercel.
2. Deploy ke production:
   ```bash
   npm run vercel:prod
   ```
