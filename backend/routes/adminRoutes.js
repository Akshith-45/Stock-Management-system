const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.put('/email', adminController.updateEmail);
router.put('/password', adminController.updatePassword);

module.exports = router;
