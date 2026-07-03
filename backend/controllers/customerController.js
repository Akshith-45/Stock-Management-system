const db = require('../config/db');
const { logActivity, logAdminActivity } = require('../utils/logger');

exports.getAllCustomers = async (req, res) => {
  try {
    const { search } = req.query;
    let sql = `
      SELECT c.*, 
             COALESCE(SUM(s.total_bill), 0) AS total_purchases, 
             COALESCE(SUM(s.due_amount), 0) AS outstanding_balance,
             MAX(s.sale_date) AS last_purchase_date,
             (
               SELECT MAX(pay.payment_date) 
               FROM payments pay 
               JOIN sales s2 ON pay.sale_id = s2.id 
               WHERE s2.customer_id = c.id
             ) AS last_payment_date,
             COUNT(CASE WHEN s.payment_status IN ('Pending', 'Unpaid') THEN 1 END) AS pending_bills_count
      FROM customers c
      LEFT JOIN sales s ON c.id = s.customer_id
      WHERE 1=1
    `;
    const params = [];

    if (search) {
      sql += ' AND (c.name LIKE ? OR c.shop_name LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }

    sql += ' GROUP BY c.id ORDER BY c.name ASC';
    const customers = await db.query(sql, params);
    
    const enriched = customers.map(cust => ({
      ...cust,
      total_purchases: parseFloat(cust.total_purchases),
      outstanding_balance: parseFloat(cust.outstanding_balance),
      payment_status: parseFloat(cust.outstanding_balance) > 0 ? 'Pending' : 'Paid'
    }));

    res.json({ success: true, customers: enriched });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getCustomerById = async (req, res) => {
  try {
    const { id } = req.params;
    const customers = await db.query(
      `SELECT c.*, 
             COALESCE(SUM(s.total_bill), 0) AS total_purchases, 
             COALESCE(SUM(s.due_amount), 0) AS outstanding_balance,
             MAX(s.sale_date) AS last_purchase_date,
             (
               SELECT MAX(pay.payment_date) 
               FROM payments pay 
               JOIN sales s2 ON pay.sale_id = s2.id 
               WHERE s2.customer_id = c.id
             ) AS last_payment_date,
             COUNT(CASE WHEN s.payment_status IN ('Pending', 'Unpaid') THEN 1 END) AS pending_bills_count
      FROM customers c
      LEFT JOIN sales s ON c.id = s.customer_id
      WHERE c.id = ?
      GROUP BY c.id`,
      [id]
    );

    if (customers.length === 0) {
      return res.status(404).json({ success: false, message: 'Customer not found.' });
    }

    const customer = {
      ...customers[0],
      total_purchases: parseFloat(customers[0].total_purchases),
      outstanding_balance: parseFloat(customers[0].outstanding_balance),
      payment_status: parseFloat(customers[0].outstanding_balance) > 0 ? 'Pending' : 'Paid'
    };

    // Fetch buyer history: products purchased, billing, status details
    const purchaseHistory = await db.query(
      `SELECT s.id, s.quantity_sold, s.sale_date, s.remarks, s.amount_received, s.due_amount, s.total_bill, s.payment_status, s.payment_due_date,
              p.name AS product_name, b.brand_name AS product_brand
       FROM sales s
       JOIN products p ON s.product_id = p.id
       LEFT JOIN brands b ON p.brand_id = b.id
       WHERE s.customer_id = ?
       ORDER BY s.sale_date DESC, s.id DESC`,
      [id]
    );

    res.json({
      success: true,
      customer,
      purchaseHistory
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const escapeHtml = (str) => {
  if (typeof str !== 'string') return str;
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
};

exports.createCustomer = async (req, res) => {
  const { name, shop_name, phone_number, address, gst_number, notes } = req.body;

  if (!name || !name.trim() || !shop_name || !shop_name.trim() || !phone_number || !phone_number.trim() || !address || !address.trim()) {
    return res.status(400).json({ success: false, message: 'Please provide all required fields.' });
  }

  const trimmedName = name.trim();
  const trimmedShop = shop_name.trim();
  const trimmedAddress = address.trim();
  const phoneTrimmed = phone_number.trim();
  const nameRegex = /^[a-zA-Z0-9\s&\-\.]+$/;

  if (trimmedName.length < 3 || trimmedName.length > 100) {
    return res.status(400).json({ success: false, message: 'Customer name must be between 3 and 100 characters.' });
  }
  if (!nameRegex.test(trimmedName)) {
    return res.status(400).json({ success: false, message: 'Customer name can only contain letters, numbers, spaces, &, -, and .' });
  }
  if (/[<>]/g.test(trimmedName)) {
    return res.status(400).json({ success: false, message: 'Customer name cannot contain HTML tags.' });
  }

  if (trimmedShop.length < 3 || trimmedShop.length > 100) {
    return res.status(400).json({ success: false, message: 'Shop name must be between 3 and 100 characters.' });
  }
  if (!nameRegex.test(trimmedShop)) {
    return res.status(400).json({ success: false, message: 'Shop name can only contain letters, numbers, spaces, &, -, and .' });
  }
  if (/[<>]/g.test(trimmedShop)) {
    return res.status(400).json({ success: false, message: 'Shop name cannot contain HTML tags.' });
  }

  if (!/^[1-9]\d{9}$/.test(phoneTrimmed) || phoneTrimmed === '0000000000') {
    return res.status(400).json({ success: false, message: 'Enter a valid 10-digit phone number.' });
  }

  if (trimmedAddress.length < 10 || trimmedAddress.length > 500) {
    return res.status(400).json({ success: false, message: 'Address must be between 10 and 500 characters.' });
  }
  if (/[<>]/g.test(trimmedAddress)) {
    return res.status(400).json({ success: false, message: 'Address cannot contain HTML tags.' });
  }
  if (/javascript:/i.test(trimmedAddress) || /<script/i.test(trimmedAddress)) {
    return res.status(400).json({ success: false, message: 'Address cannot contain scripts.' });
  }

  if (gst_number && gst_number.trim() && gst_number.trim() !== 'Not Provided') {
    const gstTrimmed = gst_number.trim().toUpperCase();
    const gstRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[A-Z0-9]{3}$/;
    if (!gstRegex.test(gstTrimmed)) {
      return res.status(400).json({ success: false, message: 'Enter a valid GST Number.' });
    }
  }

  if (notes) {
    const trimmedNotes = notes.trim();
    if (trimmedNotes.length > 500) {
      return res.status(400).json({ success: false, message: 'Notes cannot exceed 500 characters.' });
    }
    if (/[<>]/g.test(trimmedNotes)) {
      return res.status(400).json({ success: false, message: 'Notes cannot contain HTML tags.' });
    }
    if (/javascript:/i.test(trimmedNotes) || /<script/i.test(trimmedNotes)) {
      return res.status(400).json({ success: false, message: 'Notes cannot contain scripts.' });
    }
  }

  try {
    const existing = await db.query('SELECT id FROM customers WHERE phone_number = ?', [phoneTrimmed]);
    if (existing.length > 0) {
      return res.status(409).json({ success: false, message: 'A customer with this phone number is already registered.' });
    }

    const escapedName = escapeHtml(trimmedName);
    const escapedShop = escapeHtml(trimmedShop);
    const escapedAddress = escapeHtml(trimmedAddress);
    const escapedGst = gst_number ? escapeHtml(gst_number.trim()) : null;
    const escapedNotes = notes ? escapeHtml(notes.trim()) : '';

    const result = await db.query(
      `INSERT INTO customers (name, shop_name, phone_number, address, gst_number, notes) 
       VALUES (?, ?, ?, ?, ?, ?)`,
      [escapedName, escapedShop, phoneTrimmed, escapedAddress, escapedGst, escapedNotes]
    );
    
    await logActivity(`Registered customer shop "${escapedShop}" (${escapedName}).`);
    
    res.status(201).json({ success: true, message: 'Customer created successfully.', customerId: result.insertId });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateCustomer = async (req, res) => {
  const { id } = req.params;
  const { name, shop_name, phone_number, address, gst_number, notes } = req.body;

  if (!name || !name.trim() || !shop_name || !shop_name.trim() || !phone_number || !phone_number.trim() || !address || !address.trim()) {
    return res.status(400).json({ success: false, message: 'Please provide all required fields.' });
  }

  const trimmedName = name.trim();
  const trimmedShop = shop_name.trim();
  const trimmedAddress = address.trim();
  const phoneTrimmed = phone_number.trim();
  const nameRegex = /^[a-zA-Z0-9\s&\-\.]+$/;

  if (trimmedName.length < 3 || trimmedName.length > 100) {
    return res.status(400).json({ success: false, message: 'Customer name must be between 3 and 100 characters.' });
  }
  if (!nameRegex.test(trimmedName)) {
    return res.status(400).json({ success: false, message: 'Customer name can only contain letters, numbers, spaces, &, -, and .' });
  }
  if (/[<>]/g.test(trimmedName)) {
    return res.status(400).json({ success: false, message: 'Customer name cannot contain HTML tags.' });
  }

  if (trimmedShop.length < 3 || trimmedShop.length > 100) {
    return res.status(400).json({ success: false, message: 'Shop name must be between 3 and 100 characters.' });
  }
  if (!nameRegex.test(trimmedShop)) {
    return res.status(400).json({ success: false, message: 'Shop name can only contain letters, numbers, spaces, &, -, and .' });
  }
  if (/[<>]/g.test(trimmedShop)) {
    return res.status(400).json({ success: false, message: 'Shop name cannot contain HTML tags.' });
  }

  if (!/^[1-9]\d{9}$/.test(phoneTrimmed) || phoneTrimmed === '0000000000') {
    return res.status(400).json({ success: false, message: 'Enter a valid 10-digit phone number.' });
  }

  if (trimmedAddress.length < 10 || trimmedAddress.length > 500) {
    return res.status(400).json({ success: false, message: 'Address must be between 10 and 500 characters.' });
  }
  if (/[<>]/g.test(trimmedAddress)) {
    return res.status(400).json({ success: false, message: 'Address cannot contain HTML tags.' });
  }
  if (/javascript:/i.test(trimmedAddress) || /<script/i.test(trimmedAddress)) {
    return res.status(400).json({ success: false, message: 'Address cannot contain scripts.' });
  }

  if (gst_number && gst_number.trim() && gst_number.trim() !== 'Not Provided') {
    const gstTrimmed = gst_number.trim().toUpperCase();
    const gstRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[A-Z0-9]{3}$/;
    if (!gstRegex.test(gstTrimmed)) {
      return res.status(400).json({ success: false, message: 'Enter a valid GST Number.' });
    }
  }

  if (notes) {
    const trimmedNotes = notes.trim();
    if (trimmedNotes.length > 500) {
      return res.status(400).json({ success: false, message: 'Notes cannot exceed 500 characters.' });
    }
    if (/[<>]/g.test(trimmedNotes)) {
      return res.status(400).json({ success: false, message: 'Notes cannot contain HTML tags.' });
    }
    if (/javascript:/i.test(trimmedNotes) || /<script/i.test(trimmedNotes)) {
      return res.status(400).json({ success: false, message: 'Notes cannot contain scripts.' });
    }
  }

  try {
    const customers = await db.query('SELECT name, shop_name FROM customers WHERE id = ?', [id]);
    if (customers.length === 0) {
      return res.status(404).json({ success: false, message: 'Customer not found.' });
    }

    const existing = await db.query('SELECT id FROM customers WHERE phone_number = ? AND id != ?', [phoneTrimmed, id]);
    if (existing.length > 0) {
      return res.status(409).json({ success: false, message: 'A customer with this phone number is already registered.' });
    }

    const escapedName = escapeHtml(trimmedName);
    const escapedShop = escapeHtml(trimmedShop);
    const escapedAddress = escapeHtml(trimmedAddress);
    const escapedGst = gst_number ? escapeHtml(gst_number.trim()) : null;
    const escapedNotes = notes ? escapeHtml(notes.trim()) : '';

    await db.query(
      `UPDATE customers SET 
        name = ?, shop_name = ?, phone_number = ?, address = ?, gst_number = ?, notes = ? 
       WHERE id = ?`,
      [escapedName, escapedShop, phoneTrimmed, escapedAddress, escapedGst, escapedNotes, id]
    );
    
    await logActivity(`Updated details for customer shop "${escapedShop}" (${escapedName}).`);
    
    res.json({ success: true, message: 'Customer updated successfully.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteCustomer = async (req, res) => {
  try {
    const { id } = req.params;
    
    const customers = await db.query('SELECT name, shop_name FROM customers WHERE id = ?', [id]);
    const shopName = customers.length > 0 ? `"${customers[0].shop_name}" (${customers[0].name})` : `ID ${id}`;
    
    await db.query('DELETE FROM customers WHERE id = ?', [id]);
    
    await logActivity(`Administrator Email: ${req.user.email} | Date & Time: ${new Date().toISOString()} | Deleted Module: Customers | Deleted Record or Date Range: ${shopName}`);
    
    res.json({ success: true, message: 'Customer deleted successfully.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getCustomerDropdown = async (req, res) => {
  try {
    const customers = await db.query(
      'SELECT id, name, shop_name, phone_number FROM customers ORDER BY name ASC'
    );
    res.json({ success: true, customers });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
