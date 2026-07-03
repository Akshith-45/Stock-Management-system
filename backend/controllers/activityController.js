const db = require('../config/db');
const { logActivity } = require('../utils/logger');

exports.getActivityLogs = async (req, res) => {
  try {
    const logs = await db.query('SELECT * FROM activity_log ORDER BY created_at DESC');
    res.json({ success: true, logs });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteActivityRange = async (req, res) => {
  const { from, to } = req.query;

  if (!from || !to) {
    return res.status(400).json({ success: false, message: 'Please provide both From and To dates.' });
  }

  try {
    await db.query(
      'DELETE FROM activity_log WHERE created_at >= ? AND created_at <= DATE_ADD(?, INTERVAL 1 DAY)', 
      [from, to]
    );
    
    // Log the cleanup action itself
    await logActivity(`Administrator Email: ${req.user.email} | Date & Time: ${new Date().toISOString()} | Deleted Module: Activity Logs | Deleted Record or Date Range: ${from} to ${to}`);
    
    res.json({ success: true, message: 'Activity logs deleted successfully.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
