const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const AdminModel = require('../models/AdminModel');

async function login(req, res, next) {
  try {
    const { username, password } = req.body || {};

    if (!username || !password) {
      return res.status(400).json({
        status: 'error',
        message: 'Username dan password wajib diisi',
      });
    }

    const admin = await AdminModel.findByUsername(username);
    if (!admin) {
      return res.status(401).json({
        status: 'error',
        message: 'Username atau password salah',
      });
    }

    const isMatch = await bcrypt.compare(String(password), admin.password_hash);
    if (!isMatch) {
      return res.status(401).json({
        status: 'error',
        message: 'Username atau password salah',
      });
    }

    const payload = {
      admin_id: admin.admin_id,
      username: admin.username,
      nama: admin.nama,
    };

    const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1d' });

    return res.json({
      status: 'ok',
      message: 'Login berhasil',
      data: {
        token,
        admin: payload,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function me(req, res, next) {
  try {
    const admin = await AdminModel.findById(req.admin.admin_id);
    if (!admin) {
      return res.status(404).json({
        status: 'error',
        message: 'Admin tidak ditemukan',
      });
    }

    return res.json({
      status: 'ok',
      data: admin,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  login,
  me,
};
