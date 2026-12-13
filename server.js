const path = require('path');
const express = require('express');
require('dotenv').config();

const app = require('./backend/app');

const PORT = process.env.PORT || 3000;
const publicDir = path.join(__dirname, 'public');

// Serve static frontend files on the same origin for local development
const localApp = express();
localApp.use(express.static(publicDir));
localApp.use(app);

localApp.listen(PORT, () => {
  console.log(`Server Kopi Y berjalan di http://localhost:${PORT}`);
});
