const OrderModel = require('../models/OrderModel');

const PAYMENT_MAP = {
  qris: 'QRIS',
  va: 'Transfer Bank',
  'transfer bank': 'Transfer Bank',
  transfer: 'Transfer Bank',
  cod: 'COD',
};

function normalizePaymentMethod(raw) {
  if (typeof raw !== 'string' || raw.trim() === '') {
    return 'COD';
  }
  const key = raw.trim().toLowerCase();
  return PAYMENT_MAP[key] || null;
}

function parseProductId(rawId) {
  if (typeof rawId === 'number') return rawId;
  if (typeof rawId === 'string') {
    const trimmed = rawId.trim();
    if (/^\d+$/.test(trimmed)) return Number(trimmed);
    const match = trimmed.match(/(\d+)$/);
    if (match) return Number(match[1]);
  }
  return NaN;
}

async function generateUniqueOrderId() {
  for (let i = 0; i < 10; i += 1) {
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    const candidate = `KY-${randomNum}`;
    const exists = await OrderModel.isOrderIdExists(candidate);
    if (!exists) {
      return candidate;
    }
  }
  return `KY-${Date.now().toString().slice(-6)}`;
}

async function indexDeliveryAreas(req, res, next) {
  try {
    const areas = await OrderModel.getAllDeliveryAreas();
    const formatted = areas.map((area) => ({
      ...area,
      tarif_antar: Number(area.tarif_antar) || 0,
    }));

    res.json({
      status: 'ok',
      data: formatted,
    });
  } catch (err) {
    next(err);
  }
}

async function storeOrder(req, res, next) {
  try {
    if (!req.body || typeof req.body !== 'object') {
      return res.status(400).json({
        status: 'error',
        message: 'Body request JSON wajib dikirim',
      });
    }

    const {
      area_id: areaIdRaw,
      nama_pemesan: namaSnake,
      customerName: namaCamel,
      no_whatsapp: waSnake,
      customerPhone: waCamel,
      alamat_lengkap: alamatSnake,
      address: alamatCamel,
      metode_pembayaran: metodeSnake,
      paymentMethod: metodeCamel,
      items,
    } = req.body;

    const namaPemesan = String(namaSnake ?? namaCamel ?? '').trim();
    const noWhatsapp = String(waSnake ?? waCamel ?? '').trim();
    const alamatLengkap = String(alamatSnake ?? alamatCamel ?? '').trim();
    const metodeRaw = metodeSnake ?? metodeCamel ?? 'COD';
    const metodePembayaran = normalizePaymentMethod(metodeRaw);

    if (!namaPemesan) {
      return res.status(400).json({
        status: 'error',
        message: 'Nama pemesan wajib diisi',
      });
    }

    const cleanPhone = noWhatsapp.replace(/[\s-]/g, '');
    if (!/^\+?\d{9,16}$/.test(cleanPhone)) {
      return res.status(400).json({
        status: 'error',
        message: 'Nomor WhatsApp tidak valid',
      });
    }

    if (!alamatLengkap) {
      return res.status(400).json({
        status: 'error',
        message: 'Alamat pengantaran wajib diisi',
      });
    }

    if (!metodePembayaran) {
      return res.status(400).json({
        status: 'error',
        message: 'Metode pembayaran tidak valid (gunakan QRIS, Transfer Bank, atau COD)',
      });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        status: 'error',
        message: 'Keranjang pesanan tidak boleh kosong',
      });
    }

    const normalizedItems = [];
    for (const item of items) {
      if (!item || typeof item !== 'object') {
        return res.status(400).json({
          status: 'error',
          message: 'Format item pesanan tidak valid',
        });
      }

      const rawProdId = item.product_id ?? item.productId ?? item.id;
      const rawQty = item.jumlah ?? item.qty ?? item.quantity;

      const productId = parseProductId(rawProdId);
      const jumlah = Number(rawQty);

      if (!rawProdId || Number.isNaN(productId) || !Number.isInteger(productId) || productId <= 0) {
        return res.status(400).json({
          status: 'error',
          message: 'ID produk pada item pesanan tidak valid',
        });
      }

      if (!rawQty || Number.isNaN(jumlah) || !Number.isInteger(jumlah) || jumlah <= 0) {
        return res.status(400).json({
          status: 'error',
          message: 'Jumlah pesanan setiap produk harus bilangan bulat lebih dari 0',
        });
      }

      normalizedItems.push({
        product_id: productId,
        jumlah,
      });
    }

    const areas = await OrderModel.getAllDeliveryAreas();
    if (areas.length === 0) {
      return res.status(400).json({
        status: 'error',
        message: 'Data area pengantaran belum tersedia di database',
      });
    }

    let areaId;
    if (areaIdRaw === undefined || areaIdRaw === null || String(areaIdRaw).trim() === '') {
      areaId = Number(areas[0].area_id);
    } else {
      areaId = Number(areaIdRaw);
      if (Number.isNaN(areaId) || areaId <= 0) {
        return res.status(400).json({
          status: 'error',
          message: 'Wilayah / area pengantaran tidak valid',
        });
      }
    }

    const selectedArea = areas.find((a) => Number(a.area_id) === areaId);
    if (!selectedArea) {
      return res.status(400).json({
        status: 'error',
        message: 'Area pengantaran tidak ditemukan',
      });
    }

    const orderId = await generateUniqueOrderId();

    const createdOrder = await OrderModel.createOrderTransaction({
      orderId,
      areaId,
      namaPemesan,
      noWhatsapp: cleanPhone,
      alamatLengkap,
      metodePembayaran,
      tarifAntar: Number(selectedArea.tarif_antar) || 0,
      estimasiWaktu: '15-20 menit',
      items: normalizedItems,
    });

    return res.status(201).json({
      status: 'ok',
      message: 'Pesanan berhasil dibuat',
      data: {
        ...createdOrder,
        nama_area: selectedArea.nama_area,
        // Alias agar mudah dipakai frontend gaya api.js / checkout.js
        id: createdOrder.order_id,
        customerName: createdOrder.nama_pemesan,
        customerPhone: createdOrder.no_whatsapp,
        address: createdOrder.alamat_lengkap,
        paymentMethod: createdOrder.metode_pembayaran,
        shippingFee: createdOrder.tarif_antar,
        total: createdOrder.total_bayar,
      },
    });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({
        status: 'error',
        message: err.message,
      });
    }
    return next(err);
  }
}

module.exports = {
  indexDeliveryAreas,
  storeOrder,
};