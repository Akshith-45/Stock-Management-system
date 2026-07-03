const db = require('../config/db');
const { checkProductNotifications } = require('./productController');
const { logAdminActivity } = require('../utils/logger');

const escapeHtml = (str) => {
  if (typeof str !== 'string') return str;
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
};

exports.createSale = async (req, res) => {
  const { customer_id, product_id, quantity_sold, sale_date, remarks, amount_received, payment_due_date } = req.body;

  if (!customer_id || !product_id || quantity_sold === undefined || !sale_date) {
    return res.status(400).json({ success: false, message: 'Please provide all required fields.' });
  }

  const qty = Number(quantity_sold);
  if (!Number.isInteger(qty) || qty <= 0) {
    return res.status(400).json({ success: false, message: 'Quantity sold must be a whole number greater than zero.' });
  }

  const sDate = new Date(sale_date);
  if (isNaN(sDate.getTime())) {
    return res.status(400).json({ success: false, message: 'Enter a valid sale date.' });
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

    // 1. Check product stock & price
    const [products] = await connection.query('SELECT name, current_stock, selling_price FROM products WHERE id = ?', [product_id]);
    if (products.length === 0) {
      connection.release();
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    const product = products[0];
    if (product.current_stock < qty) {
      connection.release();
      return res.status(422).json({ 
        success: false, 
        message: `Insufficient stock for product "${product.name}". Available stock is ${product.current_stock}.` 
      });
    }

    // 2. Check if customer exists
    const [customers] = await connection.query('SELECT id, shop_name FROM customers WHERE id = ?', [customer_id]);
    if (customers.length === 0) {
      connection.release();
      return res.status(404).json({ success: false, message: 'Customer not found.' });
    }
    const customer = customers[0];

    // Calculate invoice totals and statuses
    const total_bill = qty * parseFloat(product.selling_price);
    const amt_rec = amount_received !== undefined ? parseFloat(amount_received) : 0;
    
    if (amt_rec < 0) {
      connection.release();
      return res.status(400).json({ success: false, message: 'Amount received cannot be negative.' });
    }

    if (amt_rec > total_bill + 0.01) {
      connection.release();
      return res.status(422).json({ success: false, message: `Amount received (₹${amt_rec}) cannot exceed the total bill amount (₹${total_bill}).` });
    }
    
    const due_amount = Math.max(0, total_bill - amt_rec);
    
    if (due_amount > 0.01) {
      if (!payment_due_date) {
        connection.release();
        return res.status(400).json({ success: false, message: 'Please select a payment due date for the outstanding balance.' });
      }
      const d = new Date(payment_due_date);
      if (isNaN(d.getTime())) {
        connection.release();
        return res.status(400).json({ success: false, message: 'Enter a valid payment due date.' });
      }
    }

    let payment_status = 'Pending';
    if (due_amount <= 0.01) {
      payment_status = 'Paid';
    } else if (amt_rec <= 0.01) {
      payment_status = 'Unpaid';
    }

    // 3. Deduct stock
    const newStock = product.current_stock - parseInt(quantity_sold);
    await connection.query('UPDATE products SET current_stock = ? WHERE id = ?', [newStock, product_id]);

    // 4. Log to sales
    const escapedRemarks = remarks ? escapeHtml(remarks.trim()) : null;
    const [result] = await connection.query(
      `INSERT INTO sales (customer_id, product_id, quantity_sold, sale_date, remarks, amount_received, due_amount, total_bill, payment_status, payment_due_date) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [customer_id, product_id, quantity_sold, sale_date, escapedRemarks, amt_rec, due_amount, total_bill, payment_status, payment_status === 'Paid' ? null : payment_due_date]
    );

    // 4.5 Generate Invoice
    const [maxRows] = await connection.query('SELECT MAX(id) AS max_id FROM invoices FOR UPDATE');
    const nextNum = (maxRows[0]?.max_id || 0) + 1;
    const year = new Date(sale_date).getFullYear();
    const invoice_number = `TM-${year}-${String(nextNum).padStart(6, '0')}`;
    const public_token = require('crypto').randomBytes(16).toString('hex');
    
    let invStatus = 'UNPAID';
    if (payment_status === 'Paid') {
      invStatus = 'PAID';
    } else if (payment_status === 'Pending') {
      invStatus = 'PARTIALLY PAID';
    }

    // Insert initial payment into payments table
    if (amt_rec > 0) {
      await connection.query(
        `INSERT INTO payments (sale_id, amount_paid, payment_date, remarks) 
         VALUES (?, ?, ?, ?)`,
        [result.insertId, amt_rec, sale_date, 'Initial payment collected at sale']
      );
    }

    // Fetch customer details
    const [custDetails] = await connection.query('SELECT phone_number, gst_number FROM customers WHERE id = ?', [customer_id]);
    const customer_phone = custDetails[0]?.phone_number || null;
    const customer_gst = custDetails[0]?.gst_number || null;

    const grand_total = total_bill;
    const subtotal = grand_total / 1.18;
    const gst_amount = grand_total - subtotal;

    const [invResult] = await connection.query(
      `INSERT INTO invoices (
         invoice_number, sale_id, customer_id, product_id, customer_phone, customer_gst, business_gst, 
         invoice_date, due_date, subtotal, gst_amount, grand_total, received_amount, pending_amount, status, public_token, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        invoice_number,
        result.insertId,
        customer_id,
        product_id,
        customer_phone,
        customer_gst,
        '36AOGPG9127A1Z9',
        sale_date,
        payment_status === 'Paid' ? null : payment_due_date,
        subtotal,
        gst_amount,
        grand_total,
        amt_rec,
        due_amount,
        invStatus,
        public_token,
        sale_date
      ]
    );

    const invoiceId = invResult.insertId;

    // Log initial payment in payment_history if amt_rec > 0
    if (amt_rec > 0) {
      await connection.query(
        `INSERT INTO payment_history (invoice_id, received_amount, remaining_amount, received_date, remarks, received_by) 
         VALUES (?, ?, ?, ?, ?, ?)`,
        [invoiceId, amt_rec, due_amount, sale_date, 'Initial payment collected at sale', req.user?.email || 'System']
      );
    }

    // 5. Update notifications
    await checkProductNotifications(product_id, connection);

    // 6. Log Activity with detailed admin action audit log
    await logAdminActivity(
      req, 
      `Recorded sale: Sold ${quantity_sold} units of "${product.name}" to "${customer.shop_name}" (Total: ₹${total_bill.toFixed(2)}, Received: ₹${amt_rec.toFixed(2)}, Status: ${payment_status})`, 
      connection
    );

    await connection.commit();
    res.status(201).json({ success: true, message: 'Sale recorded successfully.', saleId: result.insertId, invoiceNumber: invoice_number, publicToken: public_token });
  } catch (error) {
    await connection.rollback();
    res.status(500).json({ success: false, message: error.message });
  } finally {
    connection.release();
  }
};

exports.getSalesHistory = async (req, res) => {
  try {
    const sales = await db.query(
      `SELECT s.*, p.name AS product_name, b.brand_name AS product_brand, 
              c.name AS customer_name, c.shop_name AS customer_shop, c.gst_number AS customer_gst,
              i.id AS invoice_id, i.invoice_number, i.public_token
       FROM sales s
       JOIN products p ON s.product_id = p.id
       JOIN customers c ON s.customer_id = c.id
       LEFT JOIN brands b ON p.brand_id = b.id
       LEFT JOIN invoices i ON s.id = i.sale_id
       ORDER BY s.sale_date DESC, s.id DESC`
    );
    res.json({ success: true, sales });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteSale = async (req, res) => {
  const { id } = req.params;
  const pool = db.getPool();
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // 1. Get sales record details
    const [sales] = await connection.query(
      `SELECT s.product_id, s.quantity_sold, p.name AS product_name 
       FROM sales s 
       JOIN products p ON s.product_id = p.id 
       WHERE s.id = ?`,
      [id]
    );

    if (sales.length === 0) {
      connection.release();
      return res.status(404).json({ success: false, message: 'Sales record not found.' });
    }

    const sale = sales[0];

    // 2. Restore stock
    await connection.query(
      'UPDATE products SET current_stock = current_stock + ? WHERE id = ?',
      [sale.quantity_sold, sale.product_id]
    );

    // 3. Delete sale record
    await connection.query('DELETE FROM sales WHERE id = ?', [id]);

    // 4. Update notifications (in case stock is no longer low)
    await checkProductNotifications(sale.product_id, connection);

    // 5. Log activity with admin formatted log
    await logAdminActivity(
      req, 
      `Outstanding deleted: Removed sales record ID ${id} (Product: "${sale.product_name}", Qty: ${sale.quantity_sold})`, 
      connection
    );

    await connection.commit();
    res.json({ success: true, message: 'Sales record deleted and stock restored.' });
  } catch (error) {
    await connection.rollback();
    res.status(500).json({ success: false, message: error.message });
  } finally {
    connection.release();
  }
};

exports.deleteSalesRange = async (req, res) => {
  const { from, to } = req.query;

  if (!from || !to) {
    return res.status(400).json({ success: false, message: 'Please provide both From and To dates.' });
  }

  const pool = db.getPool();
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // 1. Fetch sales within range
    const [sales] = await connection.query(
      `SELECT s.product_id, s.quantity_sold, p.name AS product_name 
       FROM sales s 
       JOIN products p ON s.product_id = p.id 
       WHERE s.sale_date >= ? AND s.sale_date <= ?`,
      [from, to]
    );

    if (sales.length > 0) {
      // 2. Restore stock for each sale
      for (const sale of sales) {
        await connection.query(
          'UPDATE products SET current_stock = current_stock + ? WHERE id = ?',
          [sale.quantity_sold, sale.product_id]
        );
        await checkProductNotifications(sale.product_id, connection);
      }

      // 3. Delete sale records
      await connection.query('DELETE FROM sales WHERE sale_date >= ? AND sale_date <= ?', [from, to]);
    }

    // 4. Log activity with admin formatted log
    await logAdminActivity(
      req, 
      `Outstanding deleted: Deleted period sales range from ${from} to ${to}`, 
      connection
    );

    await connection.commit();
    res.json({ success: true, message: 'Sales records deleted and stock restored successfully.' });
  } catch (error) {
    await connection.rollback();
    res.status(500).json({ success: false, message: error.message });
  } finally {
    connection.release();
  }
};
