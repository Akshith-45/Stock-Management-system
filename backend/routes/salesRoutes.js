const express = require('express');
const router = express.Router();
const salesController = require('../controllers/salesController');
const authMiddleware = require('../middleware/authMiddleware');
const verifyPassword = require('../middleware/verifyPasswordMiddleware');

router.use(authMiddleware);

router.post('/', salesController.createSale);
router.get('/', salesController.getSalesHistory);
router.delete('/range', verifyPassword, salesController.deleteSalesRange);
router.delete('/:id', verifyPassword, salesController.deleteSale);

module.exports = router;
