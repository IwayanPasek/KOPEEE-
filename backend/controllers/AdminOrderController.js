const OrderTrackingModel = require('../models/OrderTrackingModel');

const VALID_STATUSES = [
  'Pesanan Diterima',
  'Sedang Disiapkan',
  'Dalam Pengantaran',
  'Pesanan Selesai',
];

function normalizeOrderId(rawId) {
  return String(rawId || '')
    .trim()
    .replace(/^#+/, '')
    .toUpperCase();
}

// Nomor 4: GET /api/orders/:orderId (Lacak Pesanan Publik)
async function trackOrder(req, res, next) {
  try {
    const cleanId = normalizeOrderId(req.params.orderId);
    if (!cleanId) {
      return res.status(404).json({
        status: 'error',
        message: 'Kode Pesanan Tidak Ditemukan',
      });
    }

    const order = await OrderTrackingModel.getOrderDetailById(cleanId);
    if (!order) {
      return res.status(404).json({
        status: 'error',
        message: 'Kode Pesanan Tidak Ditemukan',
      });
    }

    return res.json({
      status: 'ok',
      data: order,
    });
  } catch (err) {
    return next(err);
  }
}

// Nomor 5: GET /api/orders (Daftar Pesanan Admin)
async function listOrders(req, res, next) {
  try {
    const { status, q } = req.query;
    const orders = await OrderTrackingModel.getAllOrders({ status, search: q });

    return res.json({
      status: 'ok',
      data: orders,
    });
  } catch (err) {
    return next(err);
  }
}

// Nomor 6: PATCH /api/orders/:orderId/status (Update Status Admin)
async function updateStatus(req, res, next) {
  try {
    const cleanId = normalizeOrderId(req.params.orderId);
    const {
      status,
      estimasi_waktu: estimasiWaktu,
      catatan,
      courierId,
      courier_id: courierIdSnake,
    } = req.body || {};

    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({
        status: 'error',
        message: `Status tidak valid. Pilih salah satu: ${VALID_STATUSES.join(', ')}`,
      });
    }

    const selectedCourier = String(courierId ?? courierIdSnake ?? '').trim();
    let finalCatatan = catatan ? String(catatan).trim() : `Status diperbarui menjadi ${status}`;
    if (selectedCourier && !finalCatatan.includes('[courier:')) {
      finalCatatan = `${finalCatatan} [courier:${selectedCourier}]`;
    }

    const updated = await OrderTrackingModel.updateOrderStatusTransaction({
      orderId: cleanId,
      adminId: req.admin.admin_id,
      status,
      estimasiWaktu,
      catatan: finalCatatan,
    });

    if (!updated) {
      return res.status(404).json({
        status: 'error',
        message: 'Kode Pesanan Tidak Ditemukan',
      });
    }

    return res.json({
      status: 'ok',
      message: 'Status pesanan berhasil diperbarui',
      data: updated,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  trackOrder,
  listOrders,
  updateStatus,
};