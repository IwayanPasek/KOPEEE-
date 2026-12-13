const pool = require('../config/database');
const DeliveryAreaModel = require('./DeliveryAreaModel');
const StatusLogModel = require('./StatusLogModel');

async function getAllDeliveryAreas() {
  return DeliveryAreaModel.getAllDeliveryAreas();
}

async function isOrderIdExists(orderId) {
  const [rows] = await pool.query(
    'SELECT order_id FROM orders WHERE order_id = ? LIMIT 1',
    [orderId]
  );
  return rows.length > 0;
}

async function createOrderTransaction(orderPayload) {
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const {
      orderId,
      areaId,
      namaPemesan,
      noWhatsapp,
      alamatLengkap,
      metodePembayaran,
      tarifAntar,
      estimasiWaktu,
      items,
    } = orderPayload;

    let subtotal = 0;
    const preparedItems = [];

    for (const item of items) {
      const [prodRows] = await conn.query(
        `SELECT product_id, nama_produk, harga, stok, is_available
         FROM product
         WHERE product_id = ?
         FOR UPDATE`,
        [item.product_id]
      );

      if (prodRows.length === 0) {
        const err = new Error(`Produk dengan ID ${item.product_id} tidak ditemukan`);
        err.statusCode = 400;
        throw err;
      }

      const product = prodRows[0];
      const stokTersedia = Number(product.stok) || 0;
      const isAvailable = Boolean(product.is_available);

      if (!isAvailable || stokTersedia <= 0) {
        const err = new Error(`Produk "${product.nama_produk}" sedang habis`);
        err.statusCode = 400;
        throw err;
      }

      if (item.jumlah > stokTersedia) {
        const err = new Error(
          `Stok "${product.nama_produk}" tersisa ${stokTersedia}, tidak mencukupi jumlah ${item.jumlah}`
        );
        err.statusCode = 400;
        throw err;
      }

      const hargaSatuan = Number(product.harga);
      const subtotalItem = hargaSatuan * item.jumlah;
      subtotal += subtotalItem;

      preparedItems.push({
        product_id: product.product_id,
        jumlah: item.jumlah,
        harga_satuan: hargaSatuan,
        subtotal_item: subtotalItem,
      });
    }

    const totalBayar = subtotal + Number(tarifAntar);

    await conn.query(
      `INSERT INTO orders (
        order_id,
        area_id,
        nama_pemesan,
        no_whatsapp,
        alamat_lengkap,
        metode_pembayaran,
        subtotal,
        tarif_antar,
        total_bayar,
        status_saat_ini,
        estimasi_waktu
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pesanan Diterima', ?)`,
      [
        orderId,
        areaId,
        namaPemesan,
        noWhatsapp,
        alamatLengkap,
        metodePembayaran,
        subtotal,
        Number(tarifAntar),
        totalBayar,
        estimasiWaktu,
      ]
    );

    for (const pItem of preparedItems) {
      await conn.query(
        `INSERT INTO order_item (
          order_id,
          product_id,
          jumlah,
          harga_satuan,
          subtotal_item
        ) VALUES (?, ?, ?, ?, ?)`,
        [
          orderId,
          pItem.product_id,
          pItem.jumlah,
          pItem.harga_satuan,
          pItem.subtotal_item,
        ]
      );

      await conn.query(
        `UPDATE product
         SET stok = stok - ?
         WHERE product_id = ?`,
        [pItem.jumlah, pItem.product_id]
      );
    }

    await StatusLogModel.createLog(
      {
        orderId,
        adminId: null,
        status: 'Pesanan Diterima',
        catatan: 'Pesanan masuk melalui checkout pelanggan',
      },
      conn
    );

    await conn.commit();

    return {
      order_id: orderId,
      area_id: areaId,
      nama_pemesan: namaPemesan,
      no_whatsapp: noWhatsapp,
      alamat_lengkap: alamatLengkap,
      metode_pembayaran: metodePembayaran,
      subtotal,
      tarif_antar: Number(tarifAntar),
      total_bayar: totalBayar,
      status_saat_ini: 'Pesanan Diterima',
      estimasi_waktu: estimasiWaktu,
      items: preparedItems,
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = {
  getAllDeliveryAreas,
  isOrderIdExists,
  createOrderTransaction,
};