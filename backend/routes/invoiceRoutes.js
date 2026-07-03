const express = require('express');
const router = express.Router();
const invoiceController = require('../controllers/invoiceController');
const authMiddleware = require('../middleware/authMiddleware');

// Public route - NO authentication required!
router.get('/public/invoice/:token', invoiceController.getPublicInvoice);

// Admin routes - Authentication required!
router.post('/invoices', authMiddleware, invoiceController.createInvoiceForSale);
router.post('/invoices/send-whatsapp', authMiddleware, invoiceController.sendWhatsApp);
router.get('/invoices/download/:id', authMiddleware, invoiceController.downloadInvoice);
router.get('/invoices/history/:id', authMiddleware, invoiceController.getPaymentHistory);
router.put('/invoices/payment', authMiddleware, invoiceController.recordPayment);

// Wildcard GET route must be last
router.get('/invoices/:id', authMiddleware, invoiceController.getInvoice);

module.exports = router;
