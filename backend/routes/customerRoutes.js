const express = require('express');
const router = express.Router();
const customerController = require('../controllers/customerController');
const authMiddleware = require('../middleware/authMiddleware');
const verifyPassword = require('../middleware/verifyPasswordMiddleware');

router.use(authMiddleware);

router.get('/', customerController.getAllCustomers);
router.get('/dropdown', customerController.getCustomerDropdown);
router.get('/:id', customerController.getCustomerById);
router.post('/', customerController.createCustomer);
router.put('/:id', customerController.updateCustomer);
router.delete('/:id', verifyPassword, customerController.deleteCustomer);

module.exports = router;
