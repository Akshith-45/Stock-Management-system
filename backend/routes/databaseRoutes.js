const express = require('express');
const router = express.Router();
const databaseController = require('../controllers/databaseController');
const authMiddleware = require('../middleware/authMiddleware');
const verifyPassword = require('../middleware/verifyPasswordMiddleware');

router.use(authMiddleware);

router.delete('/products', verifyPassword, databaseController.clearProducts);
router.delete('/customers', verifyPassword, databaseController.clearCustomers);
router.delete('/inventory', verifyPassword, databaseController.clearInventory);
router.delete('/sales', verifyPassword, databaseController.clearSales);
router.delete('/activity', verifyPassword, databaseController.clearActivity);
router.delete('/notifications', verifyPassword, databaseController.clearNotifications);
router.delete('/all', verifyPassword, databaseController.clearAll);

module.exports = router;
