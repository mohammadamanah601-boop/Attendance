const express = require('express');
const clientRoutes = require('./client.routes');
const adminRoutes = require('./admin.routes');

const router = express.Router();

router.use('/client', clientRoutes);
router.use('/admin', adminRoutes);

module.exports = router;
