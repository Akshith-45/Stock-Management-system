const bcrypt = require('bcryptjs');
const db = require('../config/db');

module.exports = async (req, res, next) => {
  const adminPassword = req.headers['x-admin-password'];
  const userId = req.user.id;

  if (!adminPassword) {
    // Log failed attempt with timestamp only
    const timestamp = new Date().toISOString();
    try {
      await db.query('INSERT INTO activity_log (description) VALUES (?)', [`Failed delete verification attempt at ${timestamp}`]);
    } catch (e) {
      console.error(e.message);
    }
    return res.status(400).json({ success: false, message: 'Administrator password is required for verification.' });
  }

  try {
    const users = await db.query('SELECT password FROM users WHERE id = ?', [userId]);
    if (users.length === 0) {
      return res.status(404).json({ success: false, message: 'Administrator account not found.' });
    }

    const user = users[0];
    const isMatch = await bcrypt.compare(adminPassword, user.password);
    
    if (!isMatch) {
      // Log failed attempt with timestamp only
      const timestamp = new Date().toISOString();
      await db.query('INSERT INTO activity_log (description) VALUES (?)', [`Failed delete verification attempt at ${timestamp}`]);
      console.warn(`[Security Warning]: Failed delete verification attempt at ${timestamp}`);
      return res.status(403).json({ success: false, message: 'Incorrect administrator password.' });
    }

    // Password matches! Proceed to controller.
    next();
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
