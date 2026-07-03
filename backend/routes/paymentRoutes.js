const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');
const authMiddleware = require('../middleware/authMiddleware');

router.get('/outstanding', authMiddleware, paymentController.getOutstanding);
router.get('/outstanding/customer/:id', authMiddleware, paymentController.getOutstandingByCustomer);
router.post('/payments', authMiddleware, paymentController.createPayment);
router.put('/payments/:id', authMiddleware, paymentController.updatePayment);
router.get('/reports/outstanding', authMiddleware, paymentController.getOutstandingReport);

module.exports = router;
