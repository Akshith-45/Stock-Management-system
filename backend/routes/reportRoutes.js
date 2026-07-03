const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.get('/inventory', reportController.getInventoryReport);
router.get('/customer', reportController.getCustomerReport);
router.get('/sales', reportController.getSalesSummary);
router.get('/expiry', reportController.getExpiryReport);

module.exports = router;
