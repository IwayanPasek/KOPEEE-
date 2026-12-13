const express = require('express');
const router = express.Router();
const pool = require('../config/database');
const ProductController = require('../controllers/ProductController');
const OrderController = require('../controllers/OrderController');

const authMiddleware = require('../middleware/authMiddleware');
const AdminController = require('../controllers/AdminController');
const AdminOrderController = require('../controllers/AdminOrderController');
const AdminProductController = require('../controllers/AdminProductController');

router.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({
      status: 'ok',
      database: 'connected',
      message: 'Backend Kopi Y siap',
    });
  } catch (err) {
    res.status(500).json({
      status: 'error',
      database: 'disconnected',
      message: 'Gagal terhubung ke database',
    });
  }
});

// Route bawaan rekanmu (jangan diubah)
router.get('/categories', ProductController.indexCategories);
router.get('/products', ProductController.indexProducts);
router.get('/products/:id', ProductController.showProduct);
router.get('/delivery-areas', OrderController.indexDeliveryAreas);
router.post('/orders', OrderController.storeOrder);

// Bagian 3 - Nomor 3: Login & Profil Admin
router.post('/auth/login', AdminController.login);
router.get('/auth/me', authMiddleware, AdminController.me);

// Bagian 3 - Nomor 4: Lacak Pesanan Publik
router.get('/orders/:orderId', AdminOrderController.trackOrder);

// Bagian 3 - Nomor 5 & 6: Manajemen Pesanan Admin
router.get('/orders', authMiddleware, AdminOrderController.listOrders);
router.patch('/orders/:orderId/status', authMiddleware, AdminOrderController.updateStatus);

// Bagian 3 - Nomor 7: CRUD Kategori, Produk & Ongkir Admin
router.post('/categories', authMiddleware, AdminProductController.createCategory);
router.patch('/categories/:id', authMiddleware, AdminProductController.updateCategory);
router.delete('/categories/:id', authMiddleware, AdminProductController.deleteCategory);

router.post('/products', authMiddleware, AdminProductController.createProduct);
router.put('/products/:id', authMiddleware, AdminProductController.updateProduct);
router.patch('/products/:id', authMiddleware, AdminProductController.updateProduct);
router.delete('/products/:id', authMiddleware, AdminProductController.deleteProduct);

router.post('/delivery-areas', authMiddleware, AdminProductController.createDeliveryArea);
router.patch('/delivery-areas/:id', authMiddleware, AdminProductController.updateDeliveryArea);
router.delete('/delivery-areas/:id', authMiddleware, AdminProductController.deleteDeliveryArea);

module.exports = router;