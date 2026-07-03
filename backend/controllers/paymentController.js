const db = require('../config/db');
const { logAdminActivity } = require('../utils/logger');
const { rebuildInvoicePaymentHistory } = require('../utils/invoiceHelper');

const escapeHtml = (str) => {
  if (typeof str !== 'string') return str;
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
};

// GET /api/outstanding
exports.getOutstanding = async (req, res) => {
  try {
    const outstanding = await db.query(
      `SELECT s.id, s.customer_id, s.product_id, s.quantity_sold, s.sale_date, s.remarks,
              s.amount_received, s.due_amount, s.total_bill, s.payment_status, s.payment_due_date,
              p.name AS product_name, p.selling_price, p.purchase_price, p.current_stock,
              c.name AS customer_name, c.phone_number AS customer_phone, c.shop_name AS customer_shop,
              b.brand_name AS product_brand
       FROM sales s
       JOIN products p ON s.product_id = p.id
       JOIN customers c ON s.customer_id = c.id
       LEFT JOIN brands b ON p.brand_id = b.id
       WHERE s.payment_status IN ('Pending', 'Unpaid') AND s.due_amount > 0
       ORDER BY s.payment_due_date ASC, s.id DESC`
    );
    res.json({ success: true, outstanding });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// GET /api/outstanding/customer/:id
exports.getOutstandingByCustomer = async (req, res) => {
  const { id } = req.params;
  try {
    const outstanding = await db.query(
      `SELECT s.id, s.customer_id, s.product_id, s.quantity_sold, s.sale_date, s.remarks,
              s.amount_received, s.due_amount, s.total_bill, s.payment_status, s.payment_due_date,
              p.name AS product_name, p.selling_price, p.purchase_price, p.current_stock,
              c.name AS customer_name, c.phone_number AS customer_phone, c.shop_name AS customer_shop,
              b.brand_name AS product_brand
       FROM sales s
       JOIN products p ON s.product_id = p.id
       JOIN customers c ON s.customer_id = c.id
       LEFT JOIN brands b ON p.brand_id = b.id
       WHERE s.payment_status IN ('Pending', 'Unpaid') AND s.customer_id = ? AND s.due_amount > 0
       ORDER BY s.payment_due_date ASC, s.id DESC`,
      [id]
    );
    res.json({ success: true, outstanding });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/payments
exports.createPayment = async (req, res) => {
  const { sale_id, amount_paid, payment_date, remarks } = req.body;

  if (!sale_id || amount_paid === undefined || !payment_date) {
    return res.status(400).json({ success: false, message: 'Please provide all required fields.' });
  }

  const amt = parseFloat(amount_paid);
  if (isNaN(amt) || amt <= 0) {
    return res.status(400).json({ success: false, message: 'Payment amount must be greater than zero.' });
  }

  const pDate = new Date(payment_date);
  if (isNaN(pDate.getTime())) {
    return res.status(400).json({ success: false, message: 'Enter a valid payment date.' });
  }

  if (remarks) {
    const trimmedRemarks = remarks.trim();
    if (trimmedRemarks.length > 500) {
      return res.status(400).json({ success: false, message: 'Remarks cannot exceed 500 characters.' });
    }
    if (/[<>]/g.test(trimmedRemarks)) {
      return res.status(400).json({ success: false, message: 'Remarks cannot contain HTML tags.' });
    }
    if (/javascript:/i.test(trimmedRemarks) || /<script/i.test(trimmedRemarks)) {
      return res.status(400).json({ success: false, message: 'Remarks cannot contain scripts.' });
    }
  }

  const pool = db.getPool();
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // Fetch sale details
    const [sales] = await connection.query(
      `SELECT s.*, c.shop_name AS customer_shop, c.name AS customer_name, p.name AS product_name 
       FROM sales s 
       JOIN customers c ON s.customer_id = c.id 
       JOIN products p ON s.product_id = p.id 
       WHERE s.id = ?`,
      [sale_id]
    );

    if (sales.length === 0) {
      connection.release();
      return res.status(404).json({ success: false, message: 'Sales record not found.' });
    }

    const sale = sales[0];
    
    // Float safety validation
    if (amt > parseFloat(sale.due_amount) + 0.01) {
      connection.release();
      return res.status(422).json({ 
        success: false, 
        message: `Payment amount (₹${amt}) cannot exceed the remaining due amount (₹${sale.due_amount}).` 
      });
    }

    // Insert payment
    const escapedRemarks = remarks ? escapeHtml(remarks.trim()) : null;
    await connection.query(
      `INSERT INTO payments (sale_id, amount_paid, payment_date, remarks) 
       VALUES (?, ?, ?, ?)`,
      [sale_id, amt, payment_date, escapedRemarks]
    );

    const newAmountReceived = parseFloat(sale.amount_received) + amt;
    let newDueAmount = Math.max(0, parseFloat(sale.total_bill) - newAmountReceived);
    
    let newStatus = 'Pending';
    if (newDueAmount <= 0.01) {
      newStatus = 'Paid';
      newDueAmount = 0;
    } else if (newAmountReceived <= 0.01) {
      newStatus = 'Unpaid';
    }

    await connection.query(
      `UPDATE sales SET amount_received = ?, due_amount = ?, payment_status = ? 
       WHERE id = ?`,
      [newAmountReceived, newDueAmount, newStatus, sale_id]
    );

    // Resolve notifications related to this sale if paid
    if (newStatus === 'Paid') {
      await connection.query('UPDATE notifications SET is_read = TRUE WHERE sale_id = ? AND is_read = FALSE', [sale_id]);
    }

    // Log Activity
    await logAdminActivity(
      req, 
      `Payment received: Collected ₹${amt.toFixed(2)} from "${sale.customer_shop}" for product "${sale.product_name}" (Sale ID: ${sale_id}).`, 
      connection
    );

    if (newStatus === 'Paid') {
      await logAdminActivity(
        req, 
        `Customer payment completed: "${sale.customer_shop}" completed payment for Sale ID ${sale_id}.`, 
        connection
      );
    }

    // Rebuild invoice payment history
    await rebuildInvoicePaymentHistory(sale_id, connection);

    await connection.commit();
    res.status(201).json({ success: true, message: 'Payment recorded successfully.' });
  } catch (error) {
    await connection.rollback();
    res.status(500).json({ success: false, message: error.message });
  } finally {
    connection.release();
  }
};

// PUT /api/payments/:id
exports.updatePayment = async (req, res) => {
  const { id } = req.params;
  const { amount_paid, payment_date, remarks } = req.body;

  if (amount_paid === undefined || !payment_date) {
    return res.status(400).json({ success: false, message: 'Please provide all required fields.' });
  }

  const amt = parseFloat(amount_paid);
  if (isNaN(amt) || amt <= 0) {
    return res.status(400).json({ success: false, message: 'Payment amount must be greater than zero.' });
  }

  const pDate = new Date(payment_date);
  if (isNaN(pDate.getTime())) {
    return res.status(400).json({ success: false, message: 'Enter a valid payment date.' });
  }

  if (remarks) {
    const trimmedRemarks = remarks.trim();
    if (trimmedRemarks.length > 500) {
      return res.status(400).json({ success: false, message: 'Remarks cannot exceed 500 characters.' });
    }
    if (/[<>]/g.test(trimmedRemarks)) {
      return res.status(400).json({ success: false, message: 'Remarks cannot contain HTML tags.' });
    }
    if (/javascript:/i.test(trimmedRemarks) || /<script/i.test(trimmedRemarks)) {
      return res.status(400).json({ success: false, message: 'Remarks cannot contain scripts.' });
    }
  }

  const pool = db.getPool();
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // Fetch existing payment
    const [payments] = await connection.query('SELECT * FROM payments WHERE id = ?', [id]);
    if (payments.length === 0) {
      connection.release();
      return res.status(404).json({ success: false, message: 'Payment record not found.' });
    }
    const payment = payments[0];

    // Fetch associated sale
    const [sales] = await connection.query(
      `SELECT s.*, c.shop_name AS customer_shop, p.name AS product_name 
       FROM sales s 
       JOIN customers c ON s.customer_id = c.id 
       JOIN products p ON s.product_id = p.id 
       WHERE s.id = ?`,
      [payment.sale_id]
    );

    if (sales.length === 0) {
      connection.release();
      return res.status(404).json({ success: false, message: 'Associated sales record not found.' });
    }
    const sale = sales[0];

    // Calculate new aggregates
    const adjustedReceived = parseFloat(sale.amount_received) - parseFloat(payment.amount_paid) + amt;
    const adjustedDue = parseFloat(sale.total_bill) - adjustedReceived;

    if (adjustedReceived > parseFloat(sale.total_bill) + 0.01) {
      connection.release();
      return res.status(400).json({ 
        success: false, 
        message: `Adjusted payment total (₹${adjustedReceived}) cannot exceed the sale total bill (₹${sale.total_bill}).` 
      });
    }

    // Update payment record
    const escapedRemarks = remarks ? escapeHtml(remarks.trim()) : null;
    await connection.query(
      `UPDATE payments SET amount_paid = ?, payment_date = ?, remarks = ? 
       WHERE id = ?`,
      [amt, payment_date, escapedRemarks, id]
    );

    // Update sale record
    let newStatus = 'Pending';
    let finalDue = Math.max(0, adjustedDue);
    if (adjustedDue <= 0.01) {
      newStatus = 'Paid';
      finalDue = 0;
    } else if (adjustedReceived <= 0.01) {
      newStatus = 'Unpaid';
    }

    await connection.query(
      `UPDATE sales SET amount_received = ?, due_amount = ?, payment_status = ? 
       WHERE id = ?`,
      [adjustedReceived, finalDue, newStatus, payment.sale_id]
    );

    // Resolve notifications related to this sale if paid
    if (newStatus === 'Paid') {
      await connection.query('UPDATE notifications SET is_read = TRUE WHERE sale_id = ? AND is_read = FALSE', [payment.sale_id]);
    }

    // Log Activity
    await logAdminActivity(
      req, 
      `Payment edited: Sale ID ${sale.id} payment amount updated from ₹${parseFloat(payment.amount_paid).toFixed(2)} to ₹${amt.toFixed(2)}.`, 
      connection
    );

    // Rebuild invoice payment history
    await rebuildInvoicePaymentHistory(payment.sale_id, connection);

    await connection.commit();
    res.json({ success: true, message: 'Payment record updated successfully.' });
  } catch (error) {
    await connection.rollback();
    res.status(500).json({ success: false, message: error.message });
  } finally {
    connection.release();
  }
};

// GET /api/reports/outstanding
exports.getOutstandingReport = async (req, res) => {
  const { customer_id, status, from, to } = req.query;

  try {
    let sql = `
      SELECT s.id, s.sale_date, s.payment_due_date, s.total_bill, s.amount_received, s.due_amount, s.payment_status,
             p.name AS product_name, c.name AS customer_name, c.shop_name AS customer_shop, c.phone_number AS customer_phone
      FROM sales s
      JOIN products p ON s.product_id = p.id
      JOIN customers c ON s.customer_id = c.id
      WHERE 1=1
    `;
    const params = [];

    if (customer_id) {
      sql += ' AND s.customer_id = ?';
      params.push(customer_id);
    }

    if (status && status !== 'All') {
      const todayStr = new Date().toISOString().split('T')[0];
      if (status === 'Paid') {
        sql += " AND s.payment_status = 'Paid'";
      } else if (status === 'Pending') {
        sql += " AND s.payment_status = 'Pending' AND s.due_amount > 0";
      } else if (status === 'Unpaid') {
        sql += " AND s.payment_status = 'Unpaid' AND s.due_amount > 0";
      } else if (status === 'Overdue') {
        sql += " AND s.payment_status IN ('Pending', 'Unpaid') AND s.payment_due_date < ? AND s.due_amount > 0";
        params.push(todayStr);
      } else if (status === 'Due Today') {
        sql += " AND s.payment_status IN ('Pending', 'Unpaid') AND s.payment_due_date = ? AND s.due_amount > 0";
        params.push(todayStr);
      }
    } else {
      sql += " AND s.due_amount > 0";
    }

    if (from && to) {
      sql += ' AND s.sale_date >= ? AND s.sale_date <= ?';
      params.push(from, to);
    }

    sql += ' ORDER BY s.sale_date DESC, s.id DESC';

    const data = await db.query(sql, params);
    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
