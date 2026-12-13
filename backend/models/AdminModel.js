const pool = require('../config/database');

/**
 * Mengambil data admin berdasarkan username (termasuk password_hash untuk verifikasi login).
 */
async function findByUsername(username) {
  const [rows] = await pool.query(
    'SELECT admin_id, username, password_hash, nama, created_at FROM admin WHERE username = ? LIMIT 1',
    [String(username).trim()]
  );
  return rows[0] || null;
}

/**
 * Mengambil profil admin berdasarkan admin_id tanpa password_hash.
 */
async function findById(adminId) {
  const [rows] = await pool.query(
    'SELECT admin_id, username, nama, created_at FROM admin WHERE admin_id = ? LIMIT 1',
    [Number(adminId)]
  );
  return rows[0] || null;
}

module.exports = {
  findByUsername,
  findById,
};
