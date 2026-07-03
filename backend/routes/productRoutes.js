const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');
const authMiddleware = require('../middleware/authMiddleware');
const verifyPassword = require('../middleware/verifyPasswordMiddleware');

router.use(authMiddleware);

router.get('/', productController.getAllProducts);
router.get('/brands', productController.getBrands);
router.get('/dropdown', productController.getProductDropdown);
router.get('/:id', productController.getProductById);
router.post('/', productController.createProduct);
router.put('/:id', productController.updateProduct);
router.delete('/:id', verifyPassword, productController.deleteProduct);

module.exports = router;
