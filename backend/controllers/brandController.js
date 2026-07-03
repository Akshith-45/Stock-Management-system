const db = require('../config/db');
const { logActivity } = require('../utils/logger');

// GET /api/brands
exports.getAllBrands = async (req, res) => {
  try {
    const brands = await db.query(
      `SELECT b.*, COUNT(p.id) AS product_count 
       FROM brands b 
       LEFT JOIN products p ON b.id = p.brand_id 
       GROUP BY b.id 
       ORDER BY b.brand_name ASC`
    );
    res.json({ success: true, brands });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// GET /api/brands/search
exports.searchBrands = async (req, res) => {
  const { q } = req.query;
  try {
    const queryStr = `%${q || ''}%`;
    const brands = await db.query(
      `SELECT b.*, COUNT(p.id) AS product_count 
       FROM brands b 
       LEFT JOIN products p ON b.id = p.brand_id 
       WHERE b.brand_name LIKE ? OR b.description LIKE ? 
       GROUP BY b.id 
       ORDER BY b.brand_name ASC`,
      [queryStr, queryStr]
    );
    res.json({ success: true, brands });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/brands
const escapeHtml = (str) => {
  if (typeof str !== 'string') return str;
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
};

exports.createBrand = async (req, res) => {
  const { brand_name, description } = req.body;

  if (!brand_name || !brand_name.trim()) {
    return res.status(400).json({ success: false, message: 'Brand name is required.' });
  }

  const trimmedName = brand_name.trim();
  const nameRegex = /^[a-zA-Z0-9\s&\-\.]+$/;

  if (trimmedName.length < 3) {
    return res.status(400).json({ success: false, message: 'Brand name must be at least 3 characters.' });
  }
  if (trimmedName.length > 100) {
    return res.status(400).json({ success: false, message: 'Brand name cannot exceed 100 characters.' });
  }
  if (!nameRegex.test(trimmedName)) {
    return res.status(400).json({ success: false, message: 'Brand name can only contain letters, numbers, spaces, &, -, and .' });
  }
  if (/[<>]/g.test(trimmedName)) {
    return res.status(400).json({ success: false, message: 'Brand name cannot contain HTML tags.' });
  }

  if (description) {
    const descTrimmed = description.trim();
    if (descTrimmed.length > 500) {
      return res.status(400).json({ success: false, message: 'Description cannot exceed 500 characters.' });
    }
    if (/[<>]/g.test(descTrimmed)) {
      return res.status(400).json({ success: false, message: 'Description cannot contain HTML tags.' });
    }
    if (/javascript:/i.test(descTrimmed) || /<script/i.test(descTrimmed)) {
      return res.status(400).json({ success: false, message: 'Description cannot contain scripts.' });
    }
  }

  try {
    // Case-insensitive duplicate check
    const existing = await db.query('SELECT id FROM brands WHERE LOWER(brand_name) = LOWER(?)', [trimmedName]);
    if (existing.length > 0) {
      return res.status(409).json({ success: false, message: 'This brand already exists.' });
    }

    const escapedName = escapeHtml(trimmedName);
    const escapedDesc = description ? escapeHtml(description.trim()) : null;

    const result = await db.query(
      'INSERT INTO brands (brand_name, description) VALUES (?, ?)',
      [escapedName, escapedDesc]
    );

    await logActivity(`Created brand "${escapedName}".`);

    res.status(201).json({ success: true, message: 'Brand created successfully.', brandId: result.insertId });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// PUT /api/brands/:id
exports.updateBrand = async (req, res) => {
  const { id } = req.params;
  const { brand_name, description } = req.body;

  if (!brand_name || !brand_name.trim()) {
    return res.status(400).json({ success: false, message: 'Brand name is required.' });
  }

  const trimmedName = brand_name.trim();
  const nameRegex = /^[a-zA-Z0-9\s&\-\.]+$/;

  if (trimmedName.length < 3) {
    return res.status(400).json({ success: false, message: 'Brand name must be at least 3 characters.' });
  }
  if (trimmedName.length > 100) {
    return res.status(400).json({ success: false, message: 'Brand name cannot exceed 100 characters.' });
  }
  if (!nameRegex.test(trimmedName)) {
    return res.status(400).json({ success: false, message: 'Brand name can only contain letters, numbers, spaces, &, -, and .' });
  }
  if (/[<>]/g.test(trimmedName)) {
    return res.status(400).json({ success: false, message: 'Brand name cannot contain HTML tags.' });
  }

  if (description) {
    const descTrimmed = description.trim();
    if (descTrimmed.length > 500) {
      return res.status(400).json({ success: false, message: 'Description cannot exceed 500 characters.' });
    }
    if (/[<>]/g.test(descTrimmed)) {
      return res.status(400).json({ success: false, message: 'Description cannot contain HTML tags.' });
    }
    if (/javascript:/i.test(descTrimmed) || /<script/i.test(descTrimmed)) {
      return res.status(400).json({ success: false, message: 'Description cannot contain scripts.' });
    }
  }

  try {
    const brands = await db.query('SELECT brand_name FROM brands WHERE id = ?', [id]);
    if (brands.length === 0) {
      return res.status(404).json({ success: false, message: 'Brand not found.' });
    }

    const oldName = brands[0].brand_name;

    // Case-insensitive duplicate check (excluding current brand id)
    const existing = await db.query('SELECT id FROM brands WHERE LOWER(brand_name) = LOWER(?) AND id != ?', [trimmedName, id]);
    if (existing.length > 0) {
      return res.status(409).json({ success: false, message: 'This brand already exists.' });
    }

    const escapedName = escapeHtml(trimmedName);
    const escapedDesc = description ? escapeHtml(description.trim()) : null;

    await db.query(
      'UPDATE brands SET brand_name = ?, description = ? WHERE id = ?',
      [escapedName, escapedDesc, id]
    );

    await logActivity(`Updated brand details for "${oldName}" to "${escapedName}".`);

    res.json({ success: true, message: 'Brand updated successfully.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// DELETE /api/brands/:id
exports.deleteBrand = async (req, res) => {
  const { id } = req.params;
  const { moveTo } = req.query; // optional: id of brand to move products to

  const pool = db.getPool();
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // Get brand info for logging
    const [brands] = await connection.query('SELECT brand_name FROM brands WHERE id = ?', [id]);
    if (brands.length === 0) {
      connection.release();
      return res.status(404).json({ success: false, message: 'Brand not found.' });
    }
    const brandName = brands[0].brand_name;

    // Check if products are linked
    const [products] = await connection.query('SELECT id FROM products WHERE brand_id = ?', [id]);
    
    if (products.length > 0) {
      if (!moveTo) {
        connection.release();
        return res.status(400).json({ 
          success: false, 
          hasLinkedProducts: true,
          message: 'This brand cannot be deleted because products are assigned to it.' 
        });
      }

      // Verify the target brand exists
      const [targetBrand] = await connection.query('SELECT id FROM brands WHERE id = ?', [moveTo]);
      if (targetBrand.length === 0) {
        connection.release();
        return res.status(400).json({ success: false, message: 'Destination brand for migration not found.' });
      }

      // Move products to new brand
      await connection.query('UPDATE products SET brand_id = ? WHERE brand_id = ?', [moveTo, id]);
    }

    // Delete the brand
    await connection.query('DELETE FROM brands WHERE id = ?', [id]);

    // Standardized compliance logging
    await logActivity(
      `Administrator Email: ${req.user.email} | Date & Time: ${new Date().toISOString()} | Deleted Module: Brands | Deleted Record or Date Range: "${brandName}" (ID: ${id})`,
      connection
    );

    await connection.commit();
    res.json({ success: true, message: 'Brand deleted successfully.' });
  } catch (error) {
    await connection.rollback();
    res.status(500).json({ success: false, message: error.message });
  } finally {
    connection.release();
  }
};

exports.getBrandDropdown = async (req, res) => {
  try {
    const brands = await db.query(
      'SELECT id, brand_name FROM brands ORDER BY brand_name ASC'
    );
    res.json({ success: true, brands });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
