const express = require('express');
const router = express.Router();
const inventoryController = require('../controllers/inventoryController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.post('/', inventoryController.addStock);
router.get('/', inventoryController.getInventoryHistory);

module.exports = router;
