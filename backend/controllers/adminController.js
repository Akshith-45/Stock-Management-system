const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { logActivity } = require('../utils/logger');

exports.updateEmail = async (req, res) => {
  const { currentPassword, newEmail } = req.body;
  const userId = req.user.id;

  if (!currentPassword || !newEmail) {
    return res.status(400).json({ success: false, message: 'Please provide current password and new email.' });
  }

  // Simple email syntax verification
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!emailRegex.test(newEmail) || newEmail.includes('..') || newEmail.endsWith('.')) {
    return res.status(400).json({ success: false, message: 'Invalid email address format.' });
  }

  try {
    // 1. Check current password
    const users = await db.query('SELECT password, email FROM users WHERE id = ?', [userId]);
    if (users.length === 0) {
      return res.status(404).json({ success: false, message: 'Administrator account not found.' });
    }

    const user = users[0];
    
    // 2. Match password
    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Incorrect current password.' });
    }

    // 3. Check for email duplicates
    if (newEmail !== user.email) {
      const emailCheck = await db.query('SELECT id FROM users WHERE email = ?', [newEmail]);
      if (emailCheck.length > 0) {
        return res.status(400).json({ success: false, message: 'New email address is already in use by another user.' });
      }
    }

    // 4. Run update
    await db.query('UPDATE users SET email = ? WHERE id = ?', [newEmail, userId]);
    
    await logActivity(`Administrator updated account email address from "${user.email}" to "${newEmail}".`);

    res.json({ success: true, message: 'Administrator email updated successfully.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updatePassword = async (req, res) => {
  const { currentPassword, newPassword, confirmPassword } = req.body;
  const userId = req.user.id;

  if (!currentPassword || !newPassword || !confirmPassword) {
    return res.status(400).json({ success: false, message: 'Please fill in all password fields.' });
  }

  if (newPassword !== confirmPassword) {
    return res.status(400).json({ success: false, message: 'New passwords do not match.' });
  }

  // Complexity check
  const strongPasswordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{8,}$/;
  if (!strongPasswordRegex.test(newPassword)) {
    return res.status(400).json({ 
      success: false, 
      message: 'New password must be at least 8 characters long and contain at least one uppercase letter, one lowercase letter, one number, and one special character.' 
    });
  }

  try {
    // 1. Check current password
    const users = await db.query('SELECT password FROM users WHERE id = ?', [userId]);
    if (users.length === 0) {
      return res.status(404).json({ success: false, message: 'Administrator account not found.' });
    }

    const user = users[0];
    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Incorrect current password.' });
    }

    // 2. Update password hash
    const hashedNewPassword = await bcrypt.hash(newPassword, 10);
    await db.query('UPDATE users SET password = ? WHERE id = ?', [hashedNewPassword, userId]);

    await logActivity('Administrator changed account password.');

    res.json({ success: true, message: 'Administrator password updated successfully.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
