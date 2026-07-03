const express = require('express');
const router = express.Router();
const activityController = require('../controllers/activityController');
const authMiddleware = require('../middleware/authMiddleware');
const verifyPassword = require('../middleware/verifyPasswordMiddleware');

router.use(authMiddleware);

router.get('/', activityController.getActivityLogs);
router.delete('/range', verifyPassword, activityController.deleteActivityRange);

module.exports = router;
