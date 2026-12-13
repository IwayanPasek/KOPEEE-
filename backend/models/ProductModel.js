const pool = require('../config/database');
const CategoryModel = require('./CategoryModel');

function formatProductRow(row) {
  return {
    ...row,
    harga: Number(row.harga) || 0,
    stok: Number(row.stok) || 0,
    is_available: Boolean(row.is_available) ? 1 : 0,
  };
}

async function getAllCategories() {
  return CategoryModel.getAllCategories();
}

async function getAllProducts({ categoryId, search } = {}) {
  let sql = `
    SELECT
      p.product_id,
      p.category_id,
      c.nama_kategori,
      p.nama_produk,
      p.deskripsi,
      p.varian,
      p.foto_url,
      p.harga,
      p.stok,
      p.is_available,
      p.created_at
    FROM product p
    LEFT JOIN category c ON p.category_id = c.category_id
    WHERE 1=1
  `;
  const params = [];

  if (categoryId) {
    sql += ' AND p.category_id = ?';
    params.push(Number(categoryId));
  }

  if (search && String(search).trim() !== '') {
    const keyword = `%${String(search).trim()}%`;
    sql += ' AND (p.nama_produk LIKE ? OR p.deskripsi LIKE ? OR p.varian LIKE ?)';
    params.push(keyword, keyword, keyword);
  }

  sql += ' ORDER BY p.product_id ASC';

  const [rows] = await pool.query(sql, params);
  return rows.map(formatProductRow);
}

/**
 * Mengambil detail satu produk berdasarkan product_id beserta nama kategorinya.
 */
async function getProductById(productId) {
  const [rows] = await pool.query(
    `SELECT
       p.product_id,
       p.category_id,
       c.nama_kategori,
       p.nama_produk,
       p.deskripsi,
       p.varian,
       p.foto_url,
       p.harga,
       p.stok,
       p.is_available,
       p.created_at
     FROM product p
     LEFT JOIN category c ON p.category_id = c.category_id
     WHERE p.product_id = ?
     LIMIT 1`,
    [Number(productId)]
  );
  return rows[0] ? formatProductRow(rows[0]) : null;
}

/**
 * Menambahkan produk baru ke tabel product.
 */
async function createProduct({
  categoryId,
  namaProduk,
  deskripsi = null,
  varian = 'Regular',
  fotoUrl = null,
  harga,
  stok = 0,
  isAvailable = 1,
}) {
  const cleanName = String(namaProduk).trim();
  const cleanVariant = String(varian || 'Regular').trim() || 'Regular';
  const [result] = await pool.query(
    `INSERT INTO product (
       category_id, nama_produk, deskripsi, varian, foto_url, harga, stok, is_available
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      Number(categoryId),
      cleanName,
      deskripsi,
      cleanVariant,
      fotoUrl,
      Number(harga),
      Number(stok) || 0,
      isAvailable ? 1 : 0,
    ]
  );
  return result.insertId;
}

/**
 * Memperbarui kolom produk secara dinamis berdasarkan field yang diizinkan.
 */
async function updateProduct(productId, mappedFields) {
  const allowedFields = [
    'category_id',
    'nama_produk',
    'deskripsi',
    'varian',
    'foto_url',
    'harga',
    'stok',
    'is_available',
  ];

  const updates = [];
  const params = [];

  for (const field of allowedFields) {
    if (mappedFields[field] !== undefined) {
      updates.push(`${field} = ?`);
      if (field === 'is_available') {
        params.push(mappedFields[field] ? 1 : 0);
      } else if (['category_id', 'harga', 'stok'].includes(field)) {
        params.push(Number(mappedFields[field]));
      } else {
        params.push(mappedFields[field]);
      }
    }
  }

  if (updates.length === 0) {
    return { empty: true };
  }

  params.push(Number(productId));
  const [result] = await pool.query(
    `UPDATE product SET ${updates.join(', ')} WHERE product_id = ?`,
    params
  );

  if (result.affectedRows === 0) {
    return null;
  }

  return getProductById(productId);
}

/**
 * Menghapus produk berdasarkan product_id.
 */
async function deleteProduct(productId) {
  const [result] = await pool.query('DELETE FROM product WHERE product_id = ?', [
    Number(productId),
  ]);
  return result.affectedRows > 0;
}

module.exports = {
  getAllCategories,
  getAllProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
};
