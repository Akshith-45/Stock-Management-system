const db = require('../config/db');

async function compilePaymentNotifications(connection = db) {
  try {
    const todayStr = new Date().toISOString().split('T')[0];
    
    // 1. Delete all unread payment notifications to recreate them with fresh data
    await connection.query("DELETE FROM notifications WHERE type IN ('payment_due_today', 'payment_overdue', 'large_outstanding') AND is_read = FALSE");

    // 2. Fetch sales due today
    const dueToday = await connection.query(
      `SELECT s.id AS sale_id, s.due_amount, c.shop_name, s.customer_id
       FROM sales s
       JOIN customers c ON s.customer_id = c.id
       WHERE s.payment_due_date = ? AND s.payment_status IN ('Pending', 'Unpaid')`,
      [todayStr]
    );
    for (const s of dueToday) {
      await connection.query(
        `INSERT INTO notifications (message, type, sale_id, customer_id, is_read) 
         VALUES (?, 'payment_due_today', ?, ?, FALSE)`,
        [`Payment of ₹${parseFloat(s.due_amount).toFixed(2)} for customer "${s.shop_name}" is due today.`, s.sale_id, s.customer_id]
      );
    }

    // 3. Fetch overdue sales
    const overdue = await connection.query(
      `SELECT s.id AS sale_id, s.due_amount, s.payment_due_date, c.shop_name, s.customer_id
       FROM sales s
       JOIN customers c ON s.customer_id = c.id
       WHERE s.payment_due_date < ? AND s.payment_status IN ('Pending', 'Unpaid')`,
      [todayStr]
    );
    for (const s of overdue) {
      const dateFmt = new Date(s.payment_due_date).toLocaleDateString();
      await connection.query(
        `INSERT INTO notifications (message, type, sale_id, customer_id, is_read) 
         VALUES (?, 'payment_overdue', ?, ?, FALSE)`,
        [`Payment of ₹${parseFloat(s.due_amount).toFixed(2)} for customer "${s.shop_name}" is OVERDUE (Due Date: ${dateFmt}).`, s.sale_id, s.customer_id]
      );
    }

    // 4. Fetch customers with large outstanding balance (> 10000)
    const largeBalances = await connection.query(
      `SELECT c.id AS customer_id, c.shop_name, SUM(s.due_amount) AS total_due
       FROM sales s
       JOIN customers c ON s.customer_id = c.id
       GROUP BY c.id
       HAVING total_due > 10000`
    );
    for (const c of largeBalances) {
      await connection.query(
        `INSERT INTO notifications (message, type, customer_id, is_read) 
         VALUES (?, 'large_outstanding', ?, FALSE)`,
        [`Customer "${c.shop_name}" has a large outstanding balance of ₹${parseFloat(c.total_due).toFixed(2)}.`, c.customer_id]
      );
    }
  } catch (error) {
    console.error('Failed to compile payment notifications:', error.message);
  }
}

exports.getNotifications = async (req, res) => {
  try {
    await compilePaymentNotifications();
    
    const notifications = await db.query(
      `SELECT n.*, p.name AS product_name 
       FROM notifications n
       LEFT JOIN products p ON n.product_id = p.id
       ORDER BY n.is_read ASC, n.created_at DESC`
    );
    res.json({ success: true, notifications });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getUnreadCount = async (req, res) => {
  try {
    await compilePaymentNotifications();
    
    const result = await db.query('SELECT COUNT(*) AS count FROM notifications WHERE is_read = FALSE');
    res.json({ success: true, count: result[0].count });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.markAsRead = async (req, res) => {
  try {
    const { id } = req.params;
    await db.query('UPDATE notifications SET is_read = TRUE WHERE id = ?', [id]);
    res.json({ success: true, message: 'Notification marked as read.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.markAllAsRead = async (req, res) => {
  try {
    await db.query('UPDATE notifications SET is_read = TRUE WHERE is_read = FALSE');
    res.json({ success: true, message: 'All notifications marked as read.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
