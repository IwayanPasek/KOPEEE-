const ProductModel = require('../models/ProductModel');
const CategoryModel = require('../models/CategoryModel');
const DeliveryAreaModel = require('../models/DeliveryAreaModel');

function parsePositiveId(raw) {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function normalizeAndValidateImageUrl(raw) {
  if (raw === undefined) {
    return { provided: false, value: undefined };
  }
  if (raw === null) {
    return { provided: true, value: null };
  }
  const value = String(raw).trim();
  if (!value) {
    return { provided: true, value: null };
  }
  if (value.length > 255) {
    return { provided: true, error: 'URL gambar maksimal 255 karakter' };
  }
  if (value.startsWith('/') && !value.startsWith('//')) {
    return { provided: true, value };
  }
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return { provided: true, value };
    }
  } catch {
    // fall through to invalid URL error
  }
  return {
    provided: true,
    error: 'foto_url harus berupa URL http(s):// yang valid atau path lokal diawali /',
  };
}

// POST /api/products
async function createProduct(req, res, next) {
  try {
    const body = req.body || {};
    let categoryId = body.category_id;

    // Support category name alias from frontend UI
    if (!categoryId && body.category) {
      const cat = await CategoryModel.getCategoryByName(body.category);
      if (cat) {
        categoryId = cat.category_id;
      }
    }

    const namaProduk = body.nama_produk ?? body.name;
    const deskripsi = body.deskripsi ?? body.description ?? null;
    const varian = body.varian ?? body.variant ?? 'Regular';
    const imageCheck = normalizeAndValidateImageUrl(body.foto_url ?? body.image);
    if (imageCheck.error) {
      return res.status(400).json({
        status: 'error',
        message: imageCheck.error,
      });
    }
    const fotoUrl = imageCheck.value ?? null;
    const harga = body.harga ?? body.price;
    const isAvailableRaw =
      body.is_available !== undefined ? body.is_available : body.available;
    const isAvailable = isAvailableRaw !== undefined ? Boolean(isAvailableRaw) : true;
    const stok =
      body.stok !== undefined ? Number(body.stok) || 0 : isAvailable ? 100 : 0;

    if (!categoryId || !namaProduk || harga === undefined) {
      return res.status(400).json({
        status: 'error',
        message: 'category_id, nama_produk, dan harga wajib diisi',
      });
    }

    const insertId = await ProductModel.createProduct({
      categoryId,
      namaProduk,
      deskripsi,
      varian,
      fotoUrl,
      harga,
      stok,
      isAvailable,
    });

    const cleanName = String(namaProduk).trim();
    const cleanVariant = String(varian).trim() || 'Regular';

    return res.status(201).json({
      status: 'ok',
      message: 'Produk berhasil ditambahkan',
      data: {
        product_id: insertId,
        id: insertId,
        category_id: Number(categoryId),
        nama_produk: cleanName,
        name: cleanName,
        varian: cleanVariant,
        variant: cleanVariant,
        deskripsi,
        description: deskripsi || '',
        foto_url: fotoUrl,
        image: fotoUrl || '',
        harga: Number(harga),
        price: Number(harga),
        stok,
        is_available: isAvailable ? 1 : 0,
        available: isAvailable && stok > 0,
      },
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({
        status: 'error',
        message: 'Produk dengan nama dan varian tersebut sudah ada',
      });
    }
    if (err.code === 'ER_NO_REFERENCED_ROW_2') {
      return res.status(400).json({
        status: 'error',
        message: 'Kategori tidak ditemukan',
      });
    }
    return next(err);
  }
}

// PUT & PATCH /api/products/:id
async function updateProduct(req, res, next) {
  try {
    const productId = parsePositiveId(req.params.id);
    if (!productId) {
      return res.status(400).json({
        status: 'error',
        message: 'ID produk tidak valid',
      });
    }

    const body = req.body || {};
    const mapped = { ...body };

    if (mapped.category_id === undefined && mapped.category !== undefined) {
      const cat = await CategoryModel.getCategoryByName(mapped.category);
      if (cat) mapped.category_id = cat.category_id;
    }
    if (mapped.nama_produk === undefined && mapped.name !== undefined) mapped.nama_produk = mapped.name;
    if (mapped.deskripsi === undefined && mapped.description !== undefined) mapped.deskripsi = mapped.description;
    if (mapped.varian === undefined && mapped.variant !== undefined) mapped.varian = mapped.variant;
    if (mapped.foto_url === undefined && mapped.image !== undefined) mapped.foto_url = mapped.image;
    if (mapped.foto_url !== undefined) {
      const imageCheck = normalizeAndValidateImageUrl(mapped.foto_url);
      if (imageCheck.error) {
        return res.status(400).json({
          status: 'error',
          message: imageCheck.error,
        });
      }
      mapped.foto_url = imageCheck.value;
    }
    if (mapped.harga === undefined && mapped.price !== undefined) mapped.harga = mapped.price;
    if (mapped.is_available === undefined && mapped.available !== undefined) {
      mapped.is_available = mapped.available ? 1 : 0;
      if (mapped.stok === undefined && mapped.available) {
        mapped.stok = 100;
      }
    }

    const updated = await ProductModel.updateProduct(productId, mapped);
    if (updated && updated.empty) {
      return res.status(400).json({
        status: 'error',
        message: 'Tidak ada data yang dikirim untuk diperbarui',
      });
    }
    if (!updated) {
      return res.status(404).json({
        status: 'error',
        message: 'Produk tidak ditemukan',
      });
    }

    return res.json({
      status: 'ok',
      message: 'Produk berhasil diperbarui',
      data: { product_id: productId, ...req.body },
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({
        status: 'error',
        message: 'Kombinasi nama produk dan varian sudah digunakan',
      });
    }
    return next(err);
  }
}

// DELETE /api/products/:id
async function deleteProduct(req, res, next) {
  try {
    const productId = parsePositiveId(req.params.id);
    if (!productId) {
      return res.status(400).json({
        status: 'error',
        message: 'ID produk tidak valid',
      });
    }

    const deleted = await ProductModel.deleteProduct(productId);
    if (!deleted) {
      return res.status(404).json({
        status: 'error',
        message: 'Produk tidak ditemukan',
      });
    }

    return res.json({
      status: 'ok',
      message: 'Produk berhasil dihapus',
      data: { product_id: productId },
    });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2' || err.errno === 1451) {
      return res.status(400).json({
        status: 'error',
        message:
          'Produk tidak bisa dihapus karena sudah pernah dipesan. Silakan ubah is_available menjadi 0 atau stok menjadi 0.',
      });
    }
    return next(err);
  }
}

// POST /api/categories
async function createCategory(req, res, next) {
  try {
    const namaKategori = req.body?.nama_kategori ?? req.body?.name;
    if (!namaKategori || String(namaKategori).trim() === '') {
      return res.status(400).json({
        status: 'error',
        message: 'nama_kategori wajib diisi',
      });
    }

    const created = await CategoryModel.createCategory(namaKategori);
    return res.status(201).json({
      status: 'ok',
      message: 'Kategori berhasil ditambahkan',
      data: created,
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({
        status: 'error',
        message: 'Nama kategori sudah terdaftar',
      });
    }
    return next(err);
  }
}

// PATCH /api/categories/:id
async function updateCategory(req, res, next) {
  try {
    const categoryId = parsePositiveId(req.params.id);
    if (!categoryId) {
      return res.status(400).json({
        status: 'error',
        message: 'ID kategori tidak valid',
      });
    }

    const namaKategori = req.body?.nama_kategori ?? req.body?.name;
    if (!namaKategori || String(namaKategori).trim() === '') {
      return res.status(400).json({
        status: 'error',
        message: 'nama_kategori wajib diisi',
      });
    }

    const updated = await CategoryModel.updateCategory(categoryId, namaKategori);
    if (!updated) {
      return res.status(404).json({
        status: 'error',
        message: 'Kategori tidak ditemukan',
      });
    }

    return res.json({
      status: 'ok',
      message: 'Kategori berhasil diperbarui',
      data: updated,
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({
        status: 'error',
        message: 'Nama kategori sudah terdaftar',
      });
    }
    return next(err);
  }
}

// DELETE /api/categories/:id
async function deleteCategory(req, res, next) {
  try {
    const categoryId = parsePositiveId(req.params.id);
    if (!categoryId) {
      return res.status(400).json({
        status: 'error',
        message: 'ID kategori tidak valid',
      });
    }

    const deleted = await CategoryModel.deleteCategory(categoryId);
    if (!deleted) {
      return res.status(404).json({
        status: 'error',
        message: 'Kategori tidak ditemukan',
      });
    }

    return res.json({
      status: 'ok',
      message: 'Kategori berhasil dihapus',
      data: { category_id: categoryId },
    });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2' || err.errno === 1451) {
      return res.status(400).json({
        status: 'error',
        message: 'Kategori tidak bisa dihapus karena masih digunakan oleh produk',
      });
    }
    return next(err);
  }
}

// POST /api/delivery-areas
async function createDeliveryArea(req, res, next) {
  try {
    const { nama_area: namaArea, tarif_antar: tarifAntar } = req.body || {};
    if (!namaArea || String(namaArea).trim() === '') {
      return res.status(400).json({
        status: 'error',
        message: 'nama_area wajib diisi',
      });
    }

    if (tarifAntar !== undefined && (Number.isNaN(Number(tarifAntar)) || Number(tarifAntar) < 0)) {
      return res.status(400).json({
        status: 'error',
        message: 'tarif_antar harus berupa angka >= 0',
      });
    }

    const created = await DeliveryAreaModel.createDeliveryArea({
      namaArea,
      tarifAntar: tarifAntar ?? 0,
    });

    return res.status(201).json({
      status: 'ok',
      message: 'Area pengantaran berhasil ditambahkan',
      data: created,
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({
        status: 'error',
        message: 'Nama area pengantaran sudah terdaftar',
      });
    }
    return next(err);
  }
}

// PATCH /api/delivery-areas/:id
async function updateDeliveryArea(req, res, next) {
  try {
    const areaId = parsePositiveId(req.params.id);
    if (!areaId) {
      return res.status(400).json({
        status: 'error',
        message: 'ID area pengantaran tidak valid',
      });
    }

    const { nama_area: namaArea, tarif_antar: tarifAntar } = req.body || {};
    const updated = await DeliveryAreaModel.updateDeliveryArea(areaId, { namaArea, tarifAntar });

    if (updated && updated.empty) {
      return res.status(400).json({
        status: 'error',
        message: 'Isi nama_area atau tarif_antar yang ingin diubah',
      });
    }

    if (!updated) {
      return res.status(404).json({
        status: 'error',
        message: 'Area pengantaran tidak ditemukan',
      });
    }

    return res.json({
      status: 'ok',
      message: 'Tarif pengantaran berhasil diperbarui',
      data: updated,
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({
        status: 'error',
        message: 'Nama area pengantaran sudah terdaftar',
      });
    }
    return next(err);
  }
}

// DELETE /api/delivery-areas/:id
async function deleteDeliveryArea(req, res, next) {
  try {
    const areaId = parsePositiveId(req.params.id);
    if (!areaId) {
      return res.status(400).json({
        status: 'error',
        message: 'ID area pengantaran tidak valid',
      });
    }

    const deleted = await DeliveryAreaModel.deleteDeliveryArea(areaId);
    if (!deleted) {
      return res.status(404).json({
        status: 'error',
        message: 'Area pengantaran tidak ditemukan',
      });
    }

    return res.json({
      status: 'ok',
      message: 'Area pengantaran berhasil dihapus',
      data: { area_id: areaId },
    });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2' || err.errno === 1451) {
      return res.status(400).json({
        status: 'error',
        message: 'Area pengantaran tidak bisa dihapus karena sudah digunakan pada pesanan',
      });
    }
    return next(err);
  }
}

module.exports = {
  createProduct,
  updateProduct,
  deleteProduct,
  createCategory,
  updateCategory,
  deleteCategory,
  createDeliveryArea,
  updateDeliveryArea,
  deleteDeliveryArea,
};
