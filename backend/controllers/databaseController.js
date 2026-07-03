const db = require('../config/db');
const { logActivity } = require('../utils/logger');

// DELETE /api/database/products
exports.clearProducts = async (req, res) => {
  const pool = db.getPool();
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    
    // Deleting products cascades to sales, inventory, and notifications due to FOREIGN KEY constraints.
    await connection.query('DELETE FROM products');
    
    await logActivity(`Administrator Email: ${req.user.email} | Date & Time: ${new Date().toISOString()} | Deleted Module: Products | Deleted Record or Date Range: All Products`, connection);
    
    await connection.commit();
    res.json({ success: true, message: 'All products and associated dependencies deleted.' });
  } catch (error) {
    await connection.rollback();
    res.status(500).json({ success: false, message: error.message });
  } finally {
    connection.release();
  }
};

// DELETE /api/database/customers
exports.clearCustomers = async (req, res) => {
  const pool = db.getPool();
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    
    // Deleting customers cascades to sales due to FOREIGN KEY constraints.
    await connection.query('DELETE FROM customers');
    
    await logActivity(`Administrator Email: ${req.user.email} | Date & Time: ${new Date().toISOString()} | Deleted Module: Customers | Deleted Record or Date Range: All Customers`, connection);
    
    await connection.commit();
    res.json({ success: true, message: 'All customers and associated sales records deleted.' });
  } catch (error) {
    await connection.rollback();
    res.status(500).json({ success: false, message: error.message });
  } finally {
    connection.release();
  }
};

// DELETE /api/database/inventory
exports.clearInventory = async (req, res) => {
  try {
    await db.query('DELETE FROM inventory');
    await logActivity(`Administrator Email: ${req.user.email} | Date & Time: ${new Date().toISOString()} | Deleted Module: Inventory | Deleted Record or Date Range: All Inventory History`);
    res.json({ success: true, message: 'Inventory history timeline cleared.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// DELETE /api/database/sales
exports.clearSales = async (req, res) => {
  const pool = db.getPool();
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    
    // 1. Fetch all sales to restore stock
    const [sales] = await connection.query('SELECT product_id, quantity_sold FROM sales');
    
    // 2. Restore stocks for each sale
    for (const sale of sales) {
      await connection.query(
        'UPDATE products SET current_stock = current_stock + ? WHERE id = ?',
        [sale.quantity_sold, sale.product_id]
      );
    }
    
    // 3. Delete all sales records
    await connection.query('DELETE FROM sales');
    
    // 4. Clean notifications related to sales
    await connection.query("UPDATE notifications SET is_read = TRUE WHERE type = 'expected_sales_reached'");
    
    await logActivity(`Administrator Email: ${req.user.email} | Date & Time: ${new Date().toISOString()} | Deleted Module: Sales | Deleted Record or Date Range: All Sales Records`, connection);
    
    await connection.commit();
    res.json({ success: true, message: 'Sales history cleared and stock levels restored.' });
  } catch (error) {
    await connection.rollback();
    res.status(500).json({ success: false, message: error.message });
  } finally {
    connection.release();
  }
};

// DELETE /api/database/activity
exports.clearActivity = async (req, res) => {
  try {
    await db.query('DELETE FROM activity_log');
    await logActivity(`Administrator Email: ${req.user.email} | Date & Time: ${new Date().toISOString()} | Deleted Module: Activity Logs | Deleted Record or Date Range: All Activity Logs`);
    res.json({ success: true, message: 'Activity logs cleared.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// DELETE /api/database/notifications
exports.clearNotifications = async (req, res) => {
  try {
    await db.query('DELETE FROM notifications');
    await logActivity(`Administrator Email: ${req.user.email} | Date & Time: ${new Date().toISOString()} | Deleted Module: Notifications | Deleted Record or Date Range: All Notifications`);
    res.json({ success: true, message: 'Notifications cleared.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// DELETE /api/database/all (Complete Database Cleanup)
exports.clearAll = async (req, res) => {
  const pool = db.getPool();
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    
    await connection.query('SET FOREIGN_KEY_CHECKS = 0');
    await connection.query('TRUNCATE sales');
    await connection.query('TRUNCATE payments');
    await connection.query('TRUNCATE invoices');
    await connection.query('TRUNCATE payment_history');
    await connection.query('TRUNCATE inventory');
    await connection.query('TRUNCATE notifications');
    await connection.query('TRUNCATE customers');
    await connection.query('TRUNCATE products');
    await connection.query('TRUNCATE brands');
    await connection.query('TRUNCATE activity_log');
    await connection.query('SET FOREIGN_KEY_CHECKS = 1');
    
    // Seed default Uncategorized brand
    await connection.query("INSERT INTO brands (brand_name, description) VALUES (?, ?)", ['Uncategorized', 'Default brand for unmapped items']);

    // Seed initial activity log
    await connection.query('INSERT INTO activity_log (description) VALUES (?)', [`Administrator Email: ${req.user.email} | Date & Time: ${new Date().toISOString()} | Deleted Module: Database | Deleted Record or Date Range: Everything (Reset All Data)`]);
    
    console.log('[Database Reset]: Cleared everything except users & settings.');
    
    await connection.commit();
    res.json({ success: true, message: 'All application data has been permanently cleared.' });
  } catch (error) {
    await connection.rollback();
    res.status(500).json({ success: false, message: error.message });
  } finally {
    connection.release();
  }
};
