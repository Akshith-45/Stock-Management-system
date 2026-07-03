const db = require('../config/db');

exports.getInventoryReport = async (req, res) => {
  try {
    const data = await db.query(
      `SELECT 
        p.id, p.name, b.brand_name AS brand, p.current_stock AS available_stock,
        COALESCE((SELECT SUM(i.quantity_added) FROM inventory i WHERE i.product_id = p.id), 0) AS stock_added,
        COALESCE((SELECT SUM(s.quantity_sold) FROM sales s WHERE s.product_id = p.id), 0) AS stock_sold
      FROM products p
      JOIN brands b ON p.brand_id = b.id
      ORDER BY p.name ASC`
    );
    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getCustomerReport = async (req, res) => {
  try {
    const data = await db.query(
      `SELECT 
        c.name AS customer_name, c.shop_name,
        p.name AS product_name, b.brand_name AS product_brand,
        SUM(s.quantity_sold) AS quantity_purchased
      FROM customers c
      JOIN sales s ON c.id = s.customer_id
      JOIN products p ON s.product_id = p.id
      JOIN brands b ON p.brand_id = b.id
      GROUP BY c.id, p.id, b.brand_name
      ORDER BY c.name ASC, p.name ASC`
    );
    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getSalesSummary = async (req, res) => {
  try {
    const data = await db.query(
      `SELECT 
        p.id, p.name, b.brand_name AS brand,
        COALESCE(SUM(s.quantity_sold), 0) AS total_quantity_sold,
        p.current_stock AS remaining_stock
      FROM products p
      JOIN brands b ON p.brand_id = b.id
      LEFT JOIN sales s ON p.id = s.product_id
      GROUP BY p.id, b.brand_name
      ORDER BY total_quantity_sold DESC, p.name ASC`
    );
    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getExpiryReport = async (req, res) => {
  try {
    const data = await db.query(
      `SELECT 
        p.id, p.name, b.brand_name AS brand, p.expiry_date, p.current_stock,
        DATEDIFF(p.expiry_date, NOW()) AS days_to_expiry
      FROM products p
      JOIN brands b ON p.brand_id = b.id
      WHERE p.expiry_date <= DATE_ADD(NOW(), INTERVAL 30 DAY)
      ORDER BY p.expiry_date ASC`
    );

    // Group on backend to make it clean
    const expired = data.filter(p => p.days_to_expiry <= 0);
    const expiring30 = data.filter(p => p.days_to_expiry > 0 && p.days_to_expiry <= 30);

    res.json({ 
      success: true, 
      data: {
        expired,
        expiring30
      } 
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
