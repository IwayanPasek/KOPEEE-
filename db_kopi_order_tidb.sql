-- ============================================================================
-- Kopi Y — Skrip Import Database untuk TiDB (TiDB Cloud Serverless / TiDB Server)
-- Sumber skema: db_kopi_order.sql
--
-- Cara Import ke TiDB Cloud:
--   1. TiDB Cloud Console -> SQL Editor -> Paste & Run seluruh skrip ini, ATAU
--   2. mysql --comments --ssl-mode=VERIFY_IDENTITY \
--        -h gateway01.<region>.prod.aws.tidbcloud.com -P 4000 \
--        -u <prefix>.root -p < db_kopi_order_tidb.sql
-- ============================================================================

CREATE DATABASE IF NOT EXISTS db_kopi_order
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;

USE db_kopi_order;

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 1;

-- 1. Tabel Admin
CREATE TABLE IF NOT EXISTS admin (
  admin_id       INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  username       VARCHAR(50)   NOT NULL,
  password_hash  VARCHAR(100)  NOT NULL,
  nama           VARCHAR(100)  NOT NULL,
  created_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (admin_id),
  UNIQUE KEY uq_admin_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Tabel Kategori Produk
CREATE TABLE IF NOT EXISTS category (
  category_id    INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  nama_kategori  VARCHAR(80)   NOT NULL,
  PRIMARY KEY (category_id),
  UNIQUE KEY uq_category_nama (nama_kategori)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Tabel Produk
CREATE TABLE IF NOT EXISTS product (
  product_id     INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  category_id    INT UNSIGNED  NOT NULL,
  nama_produk    VARCHAR(120)  NOT NULL,
  deskripsi      TEXT          NULL,
  varian         VARCHAR(80)   NOT NULL DEFAULT 'Regular',
  foto_url       VARCHAR(255)  NULL,
  harga          DECIMAL(12,2) NOT NULL,
  stok           INT           NOT NULL DEFAULT 0,
  is_available   TINYINT(1)    NOT NULL DEFAULT 1,
  created_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (product_id),
  UNIQUE KEY uq_product_nama_varian (nama_produk, varian),
  KEY idx_product_category (category_id),
  KEY idx_product_available (is_available, stok),
  CONSTRAINT fk_product_category
    FOREIGN KEY (category_id) REFERENCES category (category_id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Tabel Area Pengantaran & Ongkir
CREATE TABLE IF NOT EXISTS delivery_area (
  area_id        INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  nama_area      VARCHAR(100)  NOT NULL,
  tarif_antar    DECIMAL(12,2) NOT NULL DEFAULT 0,
  PRIMARY KEY (area_id),
  UNIQUE KEY uq_area_nama (nama_area)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Tabel Pesanan
CREATE TABLE IF NOT EXISTS orders (
  order_id           VARCHAR(30)   NOT NULL,
  area_id            INT UNSIGNED  NOT NULL,
  nama_pemesan       VARCHAR(100)  NOT NULL,
  no_whatsapp        VARCHAR(20)   NOT NULL,
  alamat_lengkap     TEXT          NOT NULL,
  metode_pembayaran  VARCHAR(30)   NOT NULL DEFAULT 'COD',
  subtotal           DECIMAL(12,2) NOT NULL DEFAULT 0,
  tarif_antar        DECIMAL(12,2) NOT NULL DEFAULT 0,
  total_bayar        DECIMAL(12,2) NOT NULL DEFAULT 0,
  status_saat_ini    ENUM('Pesanan Diterima','Sedang Disiapkan','Dalam Pengantaran','Pesanan Selesai')
                     NOT NULL DEFAULT 'Pesanan Diterima',
  estimasi_waktu     VARCHAR(50)   NULL,
  created_at         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (order_id),
  KEY idx_orders_area (area_id),
  KEY idx_orders_status_created (status_saat_ini, created_at),
  KEY idx_orders_created (created_at),
  KEY idx_orders_wa (no_whatsapp),
  CONSTRAINT fk_orders_area
    FOREIGN KEY (area_id) REFERENCES delivery_area (area_id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Tabel Item Pesanan
CREATE TABLE IF NOT EXISTS order_item (
  order_item_id  INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  order_id       VARCHAR(30)   NOT NULL,
  product_id     INT UNSIGNED  NOT NULL,
  jumlah         INT           NOT NULL,
  harga_satuan   DECIMAL(12,2) NOT NULL,
  subtotal_item  DECIMAL(12,2) NOT NULL,
  PRIMARY KEY (order_item_id),
  KEY idx_item_order (order_id),
  KEY idx_item_product (product_id),
  CONSTRAINT fk_item_order
    FOREIGN KEY (order_id) REFERENCES orders (order_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_item_product
    FOREIGN KEY (product_id) REFERENCES product (product_id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Tabel Log Perubahan Status Pesanan
CREATE TABLE IF NOT EXISTS order_status_log (
  log_id           INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  order_id         VARCHAR(30)   NOT NULL,
  admin_id         INT UNSIGNED  NULL,
  status           ENUM('Pesanan Diterima','Sedang Disiapkan','Dalam Pengantaran','Pesanan Selesai')
                   NOT NULL,
  waktu_perubahan  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  catatan          VARCHAR(255)  NULL,
  PRIMARY KEY (log_id),
  KEY idx_log_order_waktu (order_id, waktu_perubahan),
  KEY idx_log_admin (admin_id),
  CONSTRAINT fk_log_order
    FOREIGN KEY (order_id) REFERENCES orders (order_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_log_admin
    FOREIGN KEY (admin_id) REFERENCES admin (admin_id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- Seed Data Awal (Idempoten dengan INSERT IGNORE)
-- ============================================================================

-- Tambahkan akun admin secara manual melalui CLI/SQL dengan password hash bcryptjs:
-- INSERT INTO admin (username, password_hash, nama) VALUES ('<username>', '<bcrypt_hash>', '<nama>');

INSERT IGNORE INTO category (nama_kategori) VALUES
  ('Espresso Based'),
  ('Manual Brew'),
  ('Cold Series');

INSERT IGNORE INTO delivery_area (nama_area, tarif_antar) VALUES
  ('Zona 1 - Radius 0-3 km',   5000),
  ('Zona 2 - Radius 3-6 km',  10000),
  ('Zona 3 - Radius 6-10 km', 15000);

INSERT IGNORE INTO product
  (category_id, nama_produk, deskripsi, varian, foto_url, harga, stok, is_available)
SELECT c.category_id, p.nama_produk, p.deskripsi, p.varian, p.foto_url, p.harga, p.stok, 1
FROM (
  SELECT 'Espresso Based' AS kategori, 'Kopi Susu Gula Aren' AS nama_produk,
         'Espresso, susu segar, dan gula aren' AS deskripsi, 'Regular' AS varian,
         '/images/kopi-susu-gula-aren.jpg' AS foto_url, 22000 AS harga, 50 AS stok
  UNION ALL SELECT 'Espresso Based', 'Cappuccino', 'Espresso dengan foam susu lembut', 'Hot',
         '/images/cappuccino.jpg', 25000, 40
  UNION ALL SELECT 'Espresso Based', 'Caffe Latte', 'Espresso dengan susu steamed', 'Hot',
         '/images/caffe-latte.jpg', 25000, 40
  UNION ALL SELECT 'Manual Brew', 'V60 Single Origin', 'Seduh manual, biji pilihan Nusantara', 'Hot',
         '/images/v60.jpg', 28000, 30
  UNION ALL SELECT 'Manual Brew', 'Japanese Iced Coffee', 'Seduh panas langsung ke es', 'Iced',
         '/images/japanese-iced.jpg', 28000, 30
  UNION ALL SELECT 'Cold Series', 'Es Kopi Kopi Y', 'Signature cold coffee Kopi Y', 'Regular',
         '/images/es-kopi-y.jpg', 24000, 60
  UNION ALL SELECT 'Cold Series', 'Cold Brew', 'Diseduh dingin 18 jam', 'Regular',
         '/images/cold-brew.jpg', 30000, 25
) AS p
JOIN category c ON c.nama_kategori = p.kategori;
