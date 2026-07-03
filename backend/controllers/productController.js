const db = require('../config/db');
const { logActivity } = require('../utils/logger');

const escapeHtml = (str) => {
  if (typeof str !== 'string') return str;
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
};

// Utility to re-evaluate and create/update notifications for a product
async function checkProductNotifications(productId, connection = db) {
  const products = await connection.query(
    'SELECT id, name, current_stock, minimum_stock_limit, expiry_date, expected_sales_date FROM products WHERE id = ?',
    [productId]
  );
  if (products.length === 0) return;

  const product = products[0];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const expiry = new Date(product.expiry_date);
  expiry.setHours(0, 0, 0, 0);

  const expectedSalesDate = new Date(product.expected_sales_date);
  expectedSalesDate.setHours(0, 0, 0, 0);

  const diffTimeExp = expiry - today;
  const diffDaysExp = Math.ceil(diffTimeExp / (1000 * 60 * 60 * 24));

  const diffTimeSales = expectedSalesDate - today;
  const diffDaysSales = Math.ceil(diffTimeSales / (1000 * 60 * 60 * 24));

  // Helper to insert notification if not already existing (unread)
  const insertNotification = async (message, type) => {
    const existing = await connection.query(
      'SELECT id FROM notifications WHERE product_id = ? AND type = ? AND is_read = FALSE',
      [productId, type]
    );
    if (existing.length === 0) {
      await connection.query(
        'INSERT INTO notifications (message, type, product_id, is_read) VALUES (?, ?, ?, FALSE)',
        [message, type, productId]
      );
    }
  };

  // Helper to mark notification as read (resolve warning)
  const resolveNotification = async (type) => {
    await connection.query(
      'UPDATE notifications SET is_read = TRUE WHERE product_id = ? AND type = ? AND is_read = FALSE',
      [productId, type]
    );
  };

  // 1. Low stock monitoring
  if (product.current_stock <= product.minimum_stock_limit) {
    await insertNotification(
      `Product "${product.name}" is low in stock (${product.current_stock} units left, limit is ${product.minimum_stock_limit}).`,
      'low_stock'
    );
  } else {
    await resolveNotification('low_stock');
  }

  // 2. Expiry monitoring
  if (diffDaysExp < 0) {
    await insertNotification(
      `Product "${product.name}" has EXPIRED on ${product.expiry_date.toISOString().split('T')[0]}.`,
      'expired'
    );
    await resolveNotification('expiring_soon');
  } else if (diffDaysExp >= 0 && diffDaysExp <= 30) {
    await insertNotification(
      `Product "${product.name}" is expiring in ${diffDaysExp} days (${product.expiry_date.toISOString().split('T')[0]}).`,
      'expiring_soon'
    );
    await resolveNotification('expired');
  } else {
    await resolveNotification('expiring_soon');
    await resolveNotification('expired');
  }

  // 3. Expected sales date monitoring
  if (product.current_stock > 0 && diffDaysSales <= 0) {
    await insertNotification(
      `Expected sales date (${product.expected_sales_date.toISOString().split('T')[0]}) for product "${product.name}" has been reached, but ${product.current_stock} units remain.`,
      'expected_sales_reached'
    );
  } else {
    await resolveNotification('expected_sales_reached');
  }
}

exports.checkProductNotifications = checkProductNotifications;

exports.getAllProducts = async (req, res) => {
  try {
    const { search, brand, filterType } = req.query; // filterType: 'low_stock', 'expiring_30', 'expiring_15', 'expiring_7', 'expired', 'all'
    let sql = `
      SELECT p.*, b.brand_name AS brand 
      FROM products p 
      LEFT JOIN brands b ON p.brand_id = b.id 
      WHERE 1=1
    `;
    const params = [];

    if (search) {
      sql += ' AND (p.name LIKE ? OR b.brand_name LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }

    if (brand) {
      sql += ' AND b.brand_name = ?';
      params.push(brand);
    }

    const todayStr = new Date().toISOString().split('T')[0];

    if (filterType === 'low_stock') {
      sql += ' AND current_stock <= minimum_stock_limit';
    } else if (filterType === 'expired') {
      sql += ' AND expiry_date <= ?';
      params.push(todayStr);
    } else if (filterType === 'expiring_7') {
      sql += ' AND expiry_date > ? AND expiry_date <= DATE_ADD(?, INTERVAL 7 DAY)';
      params.push(todayStr, todayStr);
    } else if (filterType === 'expiring_15') {
      sql += ' AND expiry_date > ? AND expiry_date <= DATE_ADD(?, INTERVAL 15 DAY)';
      params.push(todayStr, todayStr);
    } else if (filterType === 'expiring_30') {
      sql += ' AND expiry_date > ? AND expiry_date <= DATE_ADD(?, INTERVAL 30 DAY)';
      params.push(todayStr, todayStr);
    } else if (filterType === 'expiring_soon') {
      // General 30 days
      sql += ' AND expiry_date > ? AND expiry_date <= DATE_ADD(?, INTERVAL 30 DAY)';
      params.push(todayStr, todayStr);
    }

    sql += ' ORDER BY p.name ASC';
    const products = await db.query(sql, params);

    // Attach calculations to each product
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const enrichedProducts = products.map(product => {
      const expDate = new Date(product.expiry_date);
      expDate.setHours(0, 0, 0, 0);
      const estDate = new Date(product.expected_sales_date);
      estDate.setHours(0, 0, 0, 0);

      // Remaining days for expected sales
      const timeDiffSales = estDate - today;
      const remainingDaysSales = Math.ceil(timeDiffSales / (1000 * 60 * 60 * 24));

      // Expiry status details
      const timeDiffExp = expDate - today;
      const remainingDaysExp = Math.ceil(timeDiffExp / (1000 * 60 * 60 * 24));

      let expiryStatus = 'safe';
      if (remainingDaysExp < 0) {
        expiryStatus = 'expired';
      } else if (remainingDaysExp <= 30) {
        expiryStatus = 'expiring_soon';
      }

      // Stock status
      let stockStatus = 'in_stock';
      if (product.current_stock <= 0) {
        stockStatus = 'out_of_stock';
      } else if (product.current_stock <= product.minimum_stock_limit) {
        stockStatus = 'low_stock';
      }

      // Daily sales target calculation
      let dailySalesTarget = 0;
      if (product.current_stock > 0 && remainingDaysSales > 0) {
        dailySalesTarget = parseFloat((product.current_stock / remainingDaysSales).toFixed(2));
      }

      return {
        ...product,
        remainingDaysSales,
        remainingDaysExp,
        expiryStatus,
        stockStatus,
        dailySalesTarget
      };
    });

    res.json({ success: true, products: enrichedProducts });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getBrands = async (req, res) => {
  try {
    const brands = await db.query('SELECT brand_name FROM brands ORDER BY brand_name ASC');
    res.json({ success: true, brands: brands.map(b => b.brand_name) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getProductById = async (req, res) => {
  try {
    const { id } = req.params;
    const products = await db.query(
      `SELECT p.*, b.brand_name AS brand 
       FROM products p 
       LEFT JOIN brands b ON p.brand_id = b.id 
       WHERE p.id = ?`,
      [id]
    );
    if (products.length === 0) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    const product = products[0];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const estDate = new Date(product.expected_sales_date);
    estDate.setHours(0, 0, 0, 0);
    const remainingDaysSales = Math.ceil((estDate - today) / (1000 * 60 * 60 * 24));

    const expDate = new Date(product.expiry_date);
    expDate.setHours(0, 0, 0, 0);
    const remainingDaysExp = Math.ceil((expDate - today) / (1000 * 60 * 60 * 24));

    let dailySalesTarget = 0;
    if (product.current_stock > 0 && remainingDaysSales > 0) {
      dailySalesTarget = parseFloat((product.current_stock / remainingDaysSales).toFixed(2));
    }

    res.json({
      success: true,
      product: {
        ...product,
        remainingDaysSales,
        remainingDaysExp,
        dailySalesTarget
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createProduct = async (req, res) => {
  const {
    name,
    brand,
    brand_id,
    manufacturing_date,
    expiry_date,
    purchase_price,
    selling_price,
    current_stock,
    minimum_stock_limit,
    expected_sales_date
  } = req.body;

  if (
    !name ||
    (!brand && !brand_id) ||
    !manufacturing_date ||
    !expiry_date ||
    purchase_price === undefined ||
    selling_price === undefined ||
    current_stock === undefined ||
    minimum_stock_limit === undefined ||
    !expected_sales_date
  ) {
    return res.status(400).json({ success: false, message: 'Please provide all required fields.' });
  }

  const trimmedName = name.trim();
  const nameRegex = /^[a-zA-Z0-9\s&\-\.]+$/;

  if (trimmedName.length < 3) {
    return res.status(400).json({ success: false, message: 'Product name must be at least 3 characters.' });
  }
  if (trimmedName.length > 100) {
    return res.status(400).json({ success: false, message: 'Product name cannot exceed 100 characters.' });
  }
  if (!nameRegex.test(trimmedName)) {
    return res.status(400).json({ success: false, message: 'Product name can only contain letters, numbers, spaces, &, -, and .' });
  }
  if (/[<>]/g.test(trimmedName)) {
    return res.status(400).json({ success: false, message: 'Product name cannot contain HTML tags.' });
  }

  if (!brand_id && brand) {
    const trimmedBrand = brand.trim();
    if (trimmedBrand.length < 3 || trimmedBrand.length > 100) {
      return res.status(400).json({ success: false, message: 'Brand name must be between 3 and 100 characters.' });
    }
    if (!nameRegex.test(trimmedBrand)) {
      return res.status(400).json({ success: false, message: 'Brand name can only contain letters, numbers, spaces, &, -, and .' });
    }
    if (/[<>]/g.test(trimmedBrand)) {
      return res.status(400).json({ success: false, message: 'Brand name cannot contain HTML tags.' });
    }
  }

  // Duplicate Check for Product Name
  const existingProd = await db.query('SELECT id FROM products WHERE LOWER(name) = LOWER(?)', [trimmedName]);
  if (existingProd.length > 0) {
    return res.status(409).json({ success: false, message: 'Product name already exists.' });
  }

  const pPrice = parseFloat(purchase_price);
  const sPrice = parseFloat(selling_price);
  if (isNaN(pPrice) || pPrice <= 0) {
    return res.status(400).json({ success: false, message: 'Purchase price must be greater than zero.' });
  }
  if (isNaN(sPrice) || sPrice <= 0) {
    return res.status(400).json({ success: false, message: 'Selling price must be greater than zero.' });
  }
  if (sPrice < pPrice) {
    return res.status(422).json({ success: false, message: 'Selling price cannot be less than purchase price.' });
  }

  const cStock = parseInt(current_stock, 10);
  const minStock = parseInt(minimum_stock_limit, 10);
  if (isNaN(cStock) || cStock < 0) {
    return res.status(400).json({ success: false, message: 'Stock quantity cannot be negative.' });
  }
  if (isNaN(minStock) || minStock < 0) {
    return res.status(400).json({ success: false, message: 'Minimum stock limit cannot be negative.' });
  }

  const mfgDate = new Date(manufacturing_date);
  const expDate = new Date(expiry_date);
  if (expDate <= mfgDate) {
    return res.status(400).json({ success: false, message: 'Expiry date must be after manufacturing date.' });
  }

  const pool = db.getPool();
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    let resolvedBrandId = brand_id;
    if (!resolvedBrandId && brand) {
      const trimmedBrand = brand.trim();
      const escapedBrand = escapeHtml(trimmedBrand);
      const existing = await connection.query('SELECT id FROM brands WHERE LOWER(brand_name) = LOWER(?)', [trimmedBrand]);
      if (existing.length > 0) {
        resolvedBrandId = existing[0].id;
      } else {
        const [insertRes] = await connection.query('INSERT INTO brands (brand_name) VALUES (?)', [escapedBrand]);
        resolvedBrandId = insertRes.insertId;
      }
    }
    if (!resolvedBrandId) {
      const [defaultBrand] = await connection.query("SELECT id FROM brands WHERE brand_name = 'Uncategorized'");
      resolvedBrandId = defaultBrand[0]?.id;
    }

    // Get brand name for logging
    const [bInfo] = await connection.query('SELECT brand_name FROM brands WHERE id = ?', [resolvedBrandId]);
    const bName = bInfo.length > 0 ? bInfo[0].brand_name : `ID ${resolvedBrandId}`;

    const escapedProductName = escapeHtml(trimmedName);

    // 1. Insert product
    const [result] = await connection.query(
      `INSERT INTO products 
      (name, brand_id, manufacturing_date, expiry_date, purchase_price, selling_price, current_stock, minimum_stock_limit, expected_sales_date) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        escapedProductName,
        resolvedBrandId,
        manufacturing_date,
        expiry_date,
        purchase_price,
        selling_price,
        current_stock,
        minimum_stock_limit,
        expected_sales_date
      ]
    );

    const productId = result.insertId;

    // 2. If initial stock is > 0, log in inventory history
    if (parseInt(current_stock) > 0) {
      const todayStr = new Date().toISOString().split('T')[0];
      await connection.query(
        `INSERT INTO inventory 
        (product_id, quantity_added, purchase_price, expiry_date, date_added) 
        VALUES (?, ?, ?, ?, ?)`,
        [productId, current_stock, purchase_price, expiry_date, todayStr]
      );
    }

    // 3. Evaluate alerts
    await checkProductNotifications(productId, connection);

    // 4. Log Activity
    await logActivity(`Added product "${escapedProductName}" (${bName}) to catalog.`, connection);

    await connection.commit();
    res.status(201).json({ success: true, message: 'Product created successfully.', productId });
  } catch (error) {
    await connection.rollback();
    res.status(500).json({ success: false, message: error.message });
  } finally {
    connection.release();
  }
};

exports.updateProduct = async (req, res) => {
  const { id } = req.params;
  const {
    name,
    brand,
    brand_id,
    manufacturing_date,
    expiry_date,
    purchase_price,
    selling_price,
    minimum_stock_limit,
    expected_sales_date
  } = req.body;

  if (
    !name ||
    (!brand && !brand_id) ||
    !manufacturing_date ||
    !expiry_date ||
    purchase_price === undefined ||
    selling_price === undefined ||
    minimum_stock_limit === undefined ||
    !expected_sales_date
  ) {
    return res.status(400).json({ success: false, message: 'Please provide all required fields.' });
  }

  const trimmedName = name.trim();
  const nameRegex = /^[a-zA-Z0-9\s&\-\.]+$/;

  if (trimmedName.length < 3) {
    return res.status(400).json({ success: false, message: 'Product name must be at least 3 characters.' });
  }
  if (trimmedName.length > 100) {
    return res.status(400).json({ success: false, message: 'Product name cannot exceed 100 characters.' });
  }
  if (!nameRegex.test(trimmedName)) {
    return res.status(400).json({ success: false, message: 'Product name can only contain letters, numbers, spaces, &, -, and .' });
  }
  if (/[<>]/g.test(trimmedName)) {
    return res.status(400).json({ success: false, message: 'Product name cannot contain HTML tags.' });
  }

  if (!brand_id && brand) {
    const trimmedBrand = brand.trim();
    if (trimmedBrand.length < 3 || trimmedBrand.length > 100) {
      return res.status(400).json({ success: false, message: 'Brand name must be between 3 and 100 characters.' });
    }
    if (!nameRegex.test(trimmedBrand)) {
      return res.status(400).json({ success: false, message: 'Brand name can only contain letters, numbers, spaces, &, -, and .' });
    }
    if (/[<>]/g.test(trimmedBrand)) {
      return res.status(400).json({ success: false, message: 'Brand name cannot contain HTML tags.' });
    }
  }

  // Duplicate Check for Product Name excluding current ID
  const existingProd = await db.query('SELECT id FROM products WHERE LOWER(name) = LOWER(?) AND id != ?', [trimmedName, id]);
  if (existingProd.length > 0) {
    return res.status(409).json({ success: false, message: 'Product name already exists.' });
  }

  const pPrice = parseFloat(purchase_price);
  const sPrice = parseFloat(selling_price);
  if (isNaN(pPrice) || pPrice <= 0) {
    return res.status(400).json({ success: false, message: 'Purchase price must be greater than zero.' });
  }
  if (isNaN(sPrice) || sPrice <= 0) {
    return res.status(400).json({ success: false, message: 'Selling price must be greater than zero.' });
  }
  if (sPrice < pPrice) {
    return res.status(422).json({ success: false, message: 'Selling price cannot be less than purchase price.' });
  }

  const minStock = parseInt(minimum_stock_limit, 10);
  if (isNaN(minStock) || minStock < 0) {
    return res.status(400).json({ success: false, message: 'Minimum stock limit cannot be negative.' });
  }

  const mfgDate = new Date(manufacturing_date);
  const expDate = new Date(expiry_date);
  if (expDate <= mfgDate) {
    return res.status(400).json({ success: false, message: 'Expiry date must be after manufacturing date.' });
  }

  const pool = db.getPool();
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    let resolvedBrandId = brand_id;
    if (!resolvedBrandId && brand) {
      const trimmedBrand = brand.trim();
      const escapedBrand = escapeHtml(trimmedBrand);
      const existing = await connection.query('SELECT id FROM brands WHERE LOWER(brand_name) = LOWER(?)', [trimmedBrand]);
      if (existing.length > 0) {
        resolvedBrandId = existing[0].id;
      } else {
        const [insertRes] = await connection.query('INSERT INTO brands (brand_name) VALUES (?)', [escapedBrand]);
        resolvedBrandId = insertRes.insertId;
      }
    }
    if (!resolvedBrandId) {
      const [defaultBrand] = await connection.query("SELECT id FROM brands WHERE brand_name = 'Uncategorized'");
      resolvedBrandId = defaultBrand[0]?.id;
    }

    // Get brand name for logging
    const [bInfo] = await connection.query('SELECT brand_name FROM brands WHERE id = ?', [resolvedBrandId]);
    const bName = bInfo.length > 0 ? bInfo[0].brand_name : `ID ${resolvedBrandId}`;

    const escapedProductName = escapeHtml(trimmedName);

    await connection.query(
      `UPDATE products SET 
        name = ?, brand_id = ?, manufacturing_date = ?, expiry_date = ?, 
        purchase_price = ?, selling_price = ?, minimum_stock_limit = ?, expected_sales_date = ? 
      WHERE id = ?`,
      [
        escapedProductName,
        resolvedBrandId,
        manufacturing_date,
        expiry_date,
        purchase_price,
        selling_price,
        minimum_stock_limit,
        expected_sales_date,
        id
      ]
    );

    // Recheck notifications
    await checkProductNotifications(id, connection);

    // Log Activity
    await logActivity(`Updated details for product "${escapedProductName}" (${bName}).`, connection);

    await connection.commit();
    res.json({ success: true, message: 'Product updated successfully.' });
  } catch (error) {
    await connection.rollback();
    res.status(500).json({ success: false, message: error.message });
  } finally {
    connection.release();
  }
};

exports.deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Get product name first for logging
    const products = await db.query(
      `SELECT p.name, b.brand_name AS brand 
       FROM products p 
       LEFT JOIN brands b ON p.brand_id = b.id 
       WHERE p.id = ?`,
      [id]
    );
    const pName = products.length > 0 ? `"${products[0].name}" (${products[0].brand})` : `ID ${id}`;
    
    await db.query('DELETE FROM products WHERE id = ?', [id]);
    
    await logActivity(`Administrator Email: ${req.user.email} | Date & Time: ${new Date().toISOString()} | Deleted Module: Products | Deleted Record or Date Range: ${pName}`);
    
    res.json({ success: true, message: 'Product deleted successfully.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getProductDropdown = async (req, res) => {
  try {
    const products = await db.query(
      `SELECT p.id, p.name, p.selling_price, p.purchase_price, p.current_stock, p.expiry_date, p.manufacturing_date, b.brand_name AS brand 
       FROM products p
       LEFT JOIN brands b ON p.brand_id = b.id
       ORDER BY p.name ASC`
    );
    res.json({ success: true, products });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
