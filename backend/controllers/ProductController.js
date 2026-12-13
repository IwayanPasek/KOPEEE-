const ProductModel = require('../models/ProductModel');

function formatProductResponse(item) {
  const stok = Number(item.stok) || 0;
  const isAvailable = Boolean(item.is_available);
  const stokHabis = stok <= 0 || !isAvailable;

  return {
    ...item,
    stok,
    is_available: isAvailable ? 1 : 0,
    stok_habis: stokHabis,
    // Alias agar kompatibel jika frontend memakai nama properti gaya api.js
    id: item.product_id,
    name: item.nama_produk,
    category: item.nama_kategori || '',
    variant: item.varian,
    description: item.deskripsi || '',
    price: Number(item.harga) || 0,
    image: item.foto_url || '',
    available: !stokHabis,
  };
}

async function indexCategories(req, res, next) {
  try {
    const categories = await ProductModel.getAllCategories();
    res.json({
      status: 'ok',
      data: categories,
    });
  } catch (err) {
    next(err);
  }
}

async function indexProducts(req, res, next) {
  try {
    const { category_id: categoryId, q: search } = req.query;

    if (categoryId !== undefined && categoryId !== '' && Number.isNaN(Number(categoryId))) {
      return res.status(400).json({
        status: 'error',
        message: 'Parameter category_id harus berupa angka',
      });
    }

    const rows = await ProductModel.getAllProducts({ categoryId, search });
    const products = rows.map(formatProductResponse);

    res.json({
      status: 'ok',
      data: products,
    });
  } catch (err) {
    next(err);
  }
}

async function showProduct(req, res, next) {
  try {
    const productId = Number(req.params.id);
    if (Number.isNaN(productId) || productId <= 0) {
      return res.status(400).json({
        status: 'error',
        message: 'ID produk tidak valid',
      });
    }

    const product = await ProductModel.getProductById(productId);
    if (!product) {
      return res.status(404).json({
        status: 'error',
        message: 'Produk tidak ditemukan',
      });
    }

    return res.json({
      status: 'ok',
      data: formatProductResponse(product),
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  indexCategories,
  indexProducts,
  showProduct,
};
