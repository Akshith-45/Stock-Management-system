const express = require('express');
const router = express.Router();
const settingsController = require('../controllers/settingsController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.get('/', settingsController.getSettings);
router.put('/business-name', settingsController.updateBusinessName);
router.put('/password', settingsController.changePassword);
router.get('/backup', settingsController.backupDatabase);

module.exports = router;
