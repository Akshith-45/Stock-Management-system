const express = require('express');
const router = express.Router();
const brandController = require('../controllers/brandController');
const authMiddleware = require('../middleware/authMiddleware');
const verifyPassword = require('../middleware/verifyPasswordMiddleware');

router.use(authMiddleware);

router.get('/', brandController.getAllBrands);
router.get('/search', brandController.searchBrands);
router.get('/dropdown', brandController.getBrandDropdown);
router.post('/', brandController.createBrand);
router.put('/:id', brandController.updateBrand);
router.delete('/:id', verifyPassword, brandController.deleteBrand);

module.exports = router;
