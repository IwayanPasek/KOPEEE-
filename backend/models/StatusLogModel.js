const pool = require('../config/database');

async function getLogsByOrderId(orderId) {
  const [rows] = await pool.query(
    `SELECT
       l.log_id,
       l.order_id,
       l.admin_id,
       a.nama AS nama_admin,
       l.status,
       l.waktu_perubahan,
       l.catatan
     FROM order_status_log l
     LEFT JOIN admin a ON l.admin_id = a.admin_id
     WHERE l.order_id = ?
     ORDER BY l.waktu_perubahan ASC, l.log_id ASC`,
    [orderId]
  );
  return rows;
}

async function createLog({ orderId, adminId = null, status, catatan = null }, dbConn = pool) {
  const [result] = await dbConn.query(
    `INSERT INTO order_status_log (
       order_id,
       admin_id,
       status,
       catatan
     ) VALUES (?, ?, ?, ?)`,
    [orderId, adminId, status, catatan]
  );
  return result.insertId;
}

module.exports = {
  getLogsByOrderId,
  createLog,
};