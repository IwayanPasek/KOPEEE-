const pool = require('../config/database');

/**
 * Mengambil seluruh kategori produk urut berdasarkan category_id.
 */
async function getAllCategories() {
  const [rows] = await pool.query(
    'SELECT category_id, nama_kategori FROM category ORDER BY category_id ASC'
  );
  return rows;
}

/**
 * Mengambil satu kategori berdasarkan category_id.
 */
async function getCategoryById(categoryId) {
  const [rows] = await pool.query(
    'SELECT category_id, nama_kategori FROM category WHERE category_id = ? LIMIT 1',
    [Number(categoryId)]
  );
  return rows[0] || null;
}

/**
 * Mencari kategori berdasarkan nama (case-insensitive).
 */
async function getCategoryByName(namaKategori) {
  const [rows] = await pool.query(
    'SELECT category_id, nama_kategori FROM category WHERE LOWER(nama_kategori) = LOWER(?) LIMIT 1',
    [String(namaKategori).trim()]
  );
  return rows[0] || null;
}

/**
 * Menambahkan kategori baru.
 */
async function createCategory(namaKategori) {
  const cleanName = String(namaKategori).trim();
  const [result] = await pool.query(
    'INSERT INTO category (nama_kategori) VALUES (?)',
    [cleanName]
  );
  return {
    category_id: result.insertId,
    nama_kategori: cleanName,
  };
}

/**
 * Memperbarui nama kategori berdasarkan category_id.
 */
async function updateCategory(categoryId, namaKategori) {
  const cleanName = String(namaKategori).trim();
  const [result] = await pool.query(
    'UPDATE category SET nama_kategori = ? WHERE category_id = ?',
    [cleanName, Number(categoryId)]
  );
  if (result.affectedRows === 0) return null;
  return {
    category_id: Number(categoryId),
    nama_kategori: cleanName,
  };
}

/**
 * Menghapus kategori berdasarkan category_id.
 */
async function deleteCategory(categoryId) {
  const [result] = await pool.query(
    'DELETE FROM category WHERE category_id = ?',
    [Number(categoryId)]
  );
  return result.affectedRows > 0;
}

module.exports = {
  getAllCategories,
  getCategoryById,
  getCategoryByName,
  createCategory,
  updateCategory,
  deleteCategory,
};
