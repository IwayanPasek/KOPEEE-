const pool = require('../config/database');

function formatArea(row) {
  return {
    ...row,
    area_id: Number(row.area_id),
    tarif_antar: Number(row.tarif_antar) || 0,
  };
}

/**
 * Mengambil seluruh area pengantaran urut berdasarkan area_id.
 */
async function getAllDeliveryAreas() {
  const [rows] = await pool.query(
    'SELECT area_id, nama_area, tarif_antar FROM delivery_area ORDER BY area_id ASC'
  );
  return rows.map(formatArea);
}

/**
 * Mengambil satu area pengantaran berdasarkan area_id.
 */
async function getDeliveryAreaById(areaId) {
  const [rows] = await pool.query(
    'SELECT area_id, nama_area, tarif_antar FROM delivery_area WHERE area_id = ? LIMIT 1',
    [Number(areaId)]
  );
  return rows[0] ? formatArea(rows[0]) : null;
}

/**
 * Menambahkan area pengantaran baru.
 */
async function createDeliveryArea({ namaArea, tarifAntar = 0 }) {
  const cleanName = String(namaArea).trim();
  const tarif = Number(tarifAntar) || 0;
  const [result] = await pool.query(
    'INSERT INTO delivery_area (nama_area, tarif_antar) VALUES (?, ?)',
    [cleanName, tarif]
  );
  return {
    area_id: result.insertId,
    nama_area: cleanName,
    tarif_antar: tarif,
  };
}

/**
 * Memperbarui nama_area atau tarif_antar berdasarkan area_id.
 */
async function updateDeliveryArea(areaId, { namaArea, tarifAntar }) {
  const updates = [];
  const params = [];

  if (namaArea !== undefined && String(namaArea).trim() !== '') {
    updates.push('nama_area = ?');
    params.push(String(namaArea).trim());
  }
  if (tarifAntar !== undefined && !Number.isNaN(Number(tarifAntar))) {
    updates.push('tarif_antar = ?');
    params.push(Number(tarifAntar));
  }

  if (updates.length === 0) return { empty: true };

  params.push(Number(areaId));
  const [result] = await pool.query(
    `UPDATE delivery_area SET ${updates.join(', ')} WHERE area_id = ?`,
    params
  );

  if (result.affectedRows === 0) return null;
  return getDeliveryAreaById(areaId);
}

/**
 * Menghapus area pengantaran berdasarkan area_id.
 */
async function deleteDeliveryArea(areaId) {
  const [result] = await pool.query(
    'DELETE FROM delivery_area WHERE area_id = ?',
    [Number(areaId)]
  );
  return result.affectedRows > 0;
}

module.exports = {
  getAllDeliveryAreas,
  getDeliveryAreaById,
  createDeliveryArea,
  updateDeliveryArea,
  deleteDeliveryArea,
};
