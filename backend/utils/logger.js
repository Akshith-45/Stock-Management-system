const db = require('../config/db');

async function logActivity(description, connection = db) {
  try {
    if (!db.getIsConnected()) return;
    
    // Support using either the pool, a specific transaction connection, or the helper
    if (connection && typeof connection.query === 'function') {
      await connection.query('INSERT INTO activity_log (description) VALUES (?)', [description]);
    } else {
      await db.query('INSERT INTO activity_log (description) VALUES (?)', [description]);
    }
    console.log(`[Activity Logged]: ${description}`);
  } catch (error) {
    console.error('Failed to write activity log:', error.message);
  }
}

async function logAdminActivity(req, action, connection = db) {
  const admin = req.user ? req.user.email : 'System';
  const ip = req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '127.0.0.1';
  const now = new Date();
  const dateStr = now.toISOString().split('T')[0];
  const timeStr = now.toTimeString().split(' ')[0];
  
  const logStr = `Administrator: ${admin} | Date: ${dateStr} | Time: ${timeStr} | IP: ${ip} | Action: ${action}`;
  await logActivity(logStr, connection);
}

module.exports = { logActivity, logAdminActivity };
