const pool = require('../config/database');
const StatusLogModel = require('./StatusLogModel');

async function getOrderDetailById(orderId) {
  const [orders] = await pool.query(
    `SELECT
       o.*,
       d.nama_area
     FROM orders o
     LEFT JOIN delivery_area d ON o.area_id = d.area_id
     WHERE o.order_id = ?
     LIMIT 1`,
    [orderId]
  );

  if (orders.length === 0) {
    return null;
  }

  const order = orders[0];

  const [items] = await pool.query(
    `SELECT
       oi.order_item_id,
       oi.product_id,
       p.nama_produk,
       p.varian,
       p.foto_url,
       oi.jumlah,
       oi.harga_satuan,
       oi.subtotal_item
     FROM order_item oi
     LEFT JOIN product p ON oi.product_id = p.product_id
     WHERE oi.order_id = ?
     ORDER BY oi.order_item_id ASC`,
    [orderId]
  );

  const logs = await StatusLogModel.getLogsByOrderId(orderId);

  return {
    ...order,
    subtotal: Number(order.subtotal) || 0,
    tarif_antar: Number(order.tarif_antar) || 0,
    total_bayar: Number(order.total_bayar) || 0,
    items: items.map((item) => ({
      ...item,
      harga_satuan: Number(item.harga_satuan) || 0,
      subtotal_item: Number(item.subtotal_item) || 0,
    })),
    riwayat_status: logs,
  };
}

async function getAllOrders({ status, search } = {}) {
  let sql = `
    SELECT
      o.*,
      d.nama_area
    FROM orders o
    LEFT JOIN delivery_area d ON o.area_id = d.area_id
    WHERE 1=1
  `;
  const params = [];

  if (status && String(status).trim() !== '') {
    sql += ' AND o.status_saat_ini = ?';
    params.push(String(status).trim());
  }

  if (search && String(search).trim() !== '') {
    const kw = `%${String(search).trim()}%`;
    sql += ' AND (o.order_id LIKE ? OR o.nama_pemesan LIKE ? OR o.no_whatsapp LIKE ?)';
    params.push(kw, kw, kw);
  }

  sql += ' ORDER BY o.created_at DESC';

  const [rows] = await pool.query(sql, params);
  if (rows.length === 0) {
    return [];
  }

  const orderIds = rows.map((r) => r.order_id);

  const [allItems] = await pool.query(
    `SELECT
       oi.order_id,
       oi.order_item_id,
       oi.product_id,
       p.nama_produk,
       p.varian,
       p.foto_url,
       oi.jumlah,
       oi.harga_satuan,
       oi.subtotal_item
     FROM order_item oi
     LEFT JOIN product p ON oi.product_id = p.product_id
     WHERE oi.order_id IN (?)
     ORDER BY oi.order_item_id ASC`,
    [orderIds]
  );

  const [allLogs] = await pool.query(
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
     WHERE l.order_id IN (?)
     ORDER BY l.waktu_perubahan ASC, l.log_id ASC`,
    [orderIds]
  );

  const itemsByOrder = new Map();
  for (const item of allItems) {
    if (!itemsByOrder.has(item.order_id)) itemsByOrder.set(item.order_id, []);
    itemsByOrder.get(item.order_id).push({
      ...item,
      harga_satuan: Number(item.harga_satuan) || 0,
      subtotal_item: Number(item.subtotal_item) || 0,
    });
  }

  const logsByOrder = new Map();
  for (const log of allLogs) {
    if (!logsByOrder.has(log.order_id)) logsByOrder.set(log.order_id, []);
    logsByOrder.get(log.order_id).push(log);
  }

  return rows.map((row) => ({
    ...row,
    subtotal: Number(row.subtotal) || 0,
    tarif_antar: Number(row.tarif_antar) || 0,
    total_bayar: Number(row.total_bayar) || 0,
    items: itemsByOrder.get(row.order_id) || [],
    riwayat_status: logsByOrder.get(row.order_id) || [],
  }));
}

async function updateOrderStatusTransaction({ orderId, adminId, status, estimasiWaktu, catatan }) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [existing] = await conn.query(
      'SELECT order_id, status_saat_ini, estimasi_waktu FROM orders WHERE order_id = ? FOR UPDATE',
      [orderId]
    );

    if (existing.length === 0) {
      await conn.rollback();
      return null;
    }

    const nextEstimasi =
      estimasiWaktu !== undefined && String(estimasiWaktu).trim() !== ''
        ? String(estimasiWaktu).trim()
        : existing[0].estimasi_waktu;

    await conn.query(
      `UPDATE orders
       SET status_saat_ini = ?, estimasi_waktu = ?
       WHERE order_id = ?`,
      [status, nextEstimasi, orderId]
    );

    await StatusLogModel.createLog(
      {
        orderId,
        adminId,
        status,
        catatan: catatan || `Status diperbarui menjadi ${status}`,
      },
      conn
    );

    await conn.commit();
    return {
      order_id: orderId,
      status_saat_ini: status,
      estimasi_waktu: nextEstimasi,
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = {
  getOrderDetailById,
  getAllOrders,
  updateOrderStatusTransaction,
};