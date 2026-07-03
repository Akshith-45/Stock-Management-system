const db = require('../config/db');
const { checkProductNotifications } = require('./productController');
const { logActivity } = require('../utils/logger');

exports.addStock = async (req, res) => {
  const { product_id, quantity_added, purchase_price, expiry_date, date_added } = req.body;

  if (!product_id || quantity_added === undefined || purchase_price === undefined || !expiry_date || !date_added) {
    return res.status(400).json({ success: false, message: 'Please provide all required fields.' });
  }

  const qty = Number(quantity_added);
  if (!Number.isInteger(qty) || qty <= 0) {
    return res.status(400).json({ success: false, message: 'Quantity added must be a whole number greater than zero.' });
  }

  const pPrice = parseFloat(purchase_price);
  if (isNaN(pPrice) || pPrice <= 0) {
    return res.status(400).json({ success: false, message: 'Purchase price must be greater than zero.' });
  }

  const expD = new Date(expiry_date);
  if (isNaN(expD.getTime())) {
    return res.status(400).json({ success: false, message: 'Enter a valid expiry date.' });
  }

  const addedD = new Date(date_added);
  if (isNaN(addedD.getTime())) {
    return res.status(400).json({ success: false, message: 'Enter a valid date added.' });
  }

  const pool = db.getPool();
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // 1. Check if product exists
    const [products] = await connection.query('SELECT name, current_stock FROM products WHERE id = ?', [product_id]);
    if (products.length === 0) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    const currentStock = products[0].current_stock;
    const newStock = currentStock + parseInt(quantity_added);

    // 2. Update product stock and update expiry/purchase_price if required
    await connection.query(
      `UPDATE products SET 
        current_stock = ?, 
        purchase_price = ?, 
        expiry_date = ? 
      WHERE id = ?`,
      [newStock, purchase_price, expiry_date, product_id]
    );

    // 3. Log to inventory history
    await connection.query(
      `INSERT INTO inventory 
      (product_id, quantity_added, purchase_price, expiry_date, date_added) 
      VALUES (?, ?, ?, ?, ?)`,
      [product_id, quantity_added, purchase_price, expiry_date, date_added]
    );

    // 4. Update notifications (e.g. low stock alerts should resolve now that stock is added)
    await checkProductNotifications(product_id, connection);

    // 5. Log Activity
    await logActivity(`Replenished stock: Added ${quantity_added} units of "${products[0].name}".`, connection);

    await connection.commit();
    res.status(201).json({ success: true, message: 'Stock added successfully.' });
  } catch (error) {
    await connection.rollback();
    res.status(500).json({ success: false, message: error.message });
  } finally {
    connection.release();
  }
};

exports.getInventoryHistory = async (req, res) => {
  try {
    const history = await db.query(
      `SELECT i.*, p.name AS product_name, b.brand_name AS product_brand 
       FROM inventory i 
       JOIN products p ON i.product_id = p.id 
       LEFT JOIN brands b ON p.brand_id = b.id
       ORDER BY i.date_added DESC, i.id DESC`
    );
    res.json({ success: true, history });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
