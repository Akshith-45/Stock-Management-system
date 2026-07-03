const db = require('../config/db');
const { logAdminActivity } = require('../utils/logger');
const { rebuildInvoicePaymentHistory } = require('../utils/invoiceHelper');
const PDFDocument = require('pdfkit');
const path = require('path');
const fs = require('fs');

// Helper to retrieve full invoice details by a WHERE clause object
async function getInvoiceDetails(whereClause, params) {
  const query = `
    SELECT i.id AS invoice_id, i.invoice_number, i.status AS invoice_status, i.public_token, i.created_at AS invoice_date,
           i.due_date AS payment_due_date, i.subtotal, i.gst_amount, i.grand_total, i.received_amount, i.pending_amount,
           s.id AS sale_id, s.quantity_sold, s.sale_date, s.remarks AS sale_remarks,
           p.name AS product_name, p.selling_price, p.purchase_price,
           b.brand_name AS product_brand,
           c.id AS customer_id, c.name AS customer_name, c.shop_name AS customer_shop, c.address AS customer_address, 
           i.customer_phone, i.customer_gst
    FROM invoices i
    JOIN sales s ON i.sale_id = s.id
    JOIN products p ON s.product_id = p.id
    JOIN customers c ON s.customer_id = c.id
    LEFT JOIN brands b ON p.brand_id = b.id
    WHERE ${whereClause}
  `;
  const rows = await db.query(query, params);
  if (rows.length === 0) return null;
  const inv = rows[0];

  // Fetch payment history
  const history = await db.query(
    `SELECT id, received_amount, remaining_amount, received_date, remarks, received_by 
     FROM payment_history 
     WHERE invoice_id = ? 
     ORDER BY received_date DESC, id DESC`,
    [inv.invoice_id]
  );

  return {
    invoice: {
      id: inv.invoice_id,
      invoice_number: inv.invoice_number,
      public_token: inv.public_token,
      status: inv.invoice_status,
      created_at: inv.invoice_date,
      sale_id: inv.sale_id,
      quantity_sold: inv.quantity_sold,
      sale_date: inv.sale_date,
      remarks: inv.sale_remarks,
      amount_received: parseFloat(inv.received_amount),
      due_amount: parseFloat(inv.pending_amount),
      total_bill: parseFloat(inv.grand_total),
      subtotal: parseFloat(inv.subtotal),
      gst_amount: parseFloat(inv.gst_amount),
      payment_due_date: inv.payment_due_date,
      product_name: inv.product_name,
      product_brand: inv.product_brand || 'Uncategorized',
      selling_price: parseFloat(inv.selling_price),
      customer_id: inv.customer_id,
      customer_name: inv.customer_name,
      customer_shop: inv.customer_shop,
      customer_phone: inv.customer_phone,
      customer_address: inv.customer_address,
      customer_gst: inv.customer_gst || 'Not Provided'
    },
    paymentHistory: history.map(h => ({
      id: h.id,
      received_amount: parseFloat(h.received_amount),
      remaining_amount: parseFloat(h.remaining_amount),
      received_date: h.received_date,
      remarks: h.remarks || '',
      received_by: h.received_by || 'System'
    }))
  };
}

// GET /api/invoices/:id
exports.getInvoice = async (req, res) => {
  const { id } = req.params;
  try {
    // Look up by invoice ID first, then by sale_id if not found by invoice ID
    let details = await getInvoiceDetails('i.id = ?', [id]);
    if (!details) {
      details = await getInvoiceDetails('i.sale_id = ?', [id]);
    }
    if (!details) {
      return res.status(404).json({ success: false, message: 'Invoice not found.' });
    }
    res.json({ success: true, ...details });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// GET /api/public/invoice/:token
exports.getPublicInvoice = async (req, res) => {
  const { token } = req.params;
  try {
    let details = await getInvoiceDetails('i.public_token = ?', [token]);
    if (!details) {
      details = await getInvoiceDetails('i.invoice_number = ?', [token]);
    }
    if (!details) {
      return res.status(404).json({ success: false, message: 'Invoice not found.' });
    }
    res.json({ success: true, ...details });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// GET /api/invoices/history/:id
exports.getPaymentHistory = async (req, res) => {
  const { id } = req.params;
  try {
    const history = await db.query(
      `SELECT id, received_amount, remaining_amount, received_date, remarks, received_by 
       FROM payment_history 
       WHERE invoice_id = ? 
       ORDER BY received_date DESC, id DESC`,
      [id]
    );
    res.json({ success: true, paymentHistory: history });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// PUT /api/invoices/payment
exports.recordPayment = async (req, res) => {
  const { invoice_id, amount_paid, payment_date, remarks } = req.body;
  if (!invoice_id || amount_paid === undefined || !payment_date) {
    return res.status(400).json({ success: false, message: 'Please provide all required fields.' });
  }

  const amt = parseFloat(amount_paid);
  if (isNaN(amt) || amt <= 0) {
    return res.status(400).json({ success: false, message: 'Payment amount must be greater than zero.' });
  }

  const pool = db.getPool();
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [invoices] = await connection.query(
      `SELECT i.*, s.total_bill, s.amount_received, s.due_amount, s.customer_id, s.product_id,
              c.shop_name AS customer_shop, p.name AS product_name 
       FROM invoices i 
       JOIN sales s ON i.sale_id = s.id 
       JOIN customers c ON s.customer_id = c.id
       JOIN products p ON s.product_id = p.id
       WHERE i.id = ?`,
      [invoice_id]
    );

    if (invoices.length === 0) {
      connection.release();
      return res.status(404).json({ success: false, message: 'Invoice not found.' });
    }

    const invoice = invoices[0];
    const saleId = invoice.sale_id;

    if (amt > parseFloat(invoice.due_amount) + 0.01) {
      connection.release();
      return res.status(400).json({ 
        success: false, 
        message: `Payment amount (₹${amt}) cannot exceed remaining due amount (₹${invoice.due_amount}).` 
      });
    }

    // 1. Insert into payments table
    await connection.query(
      `INSERT INTO payments (sale_id, amount_paid, payment_date, remarks) 
       VALUES (?, ?, ?, ?)`,
      [saleId, amt, payment_date, remarks || null]
    );

    // 2. Update sales record
    const newAmountReceived = parseFloat(invoice.amount_received) + amt;
    let newDueAmount = Math.max(0, parseFloat(invoice.total_bill) - newAmountReceived);
    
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
      [newAmountReceived, newDueAmount, newStatus, saleId]
    );

    // 3. Rebuild invoice payment history and update invoice status
    await rebuildInvoicePaymentHistory(saleId, connection);

    // Resolve notifications related to this sale if paid
    if (newStatus === 'Paid') {
      await connection.query('UPDATE notifications SET is_read = TRUE WHERE sale_id = ? AND is_read = FALSE', [saleId]);
    }

    // Log Activity
    await logAdminActivity(
      req, 
      `Recorded payment of ₹${amt.toFixed(2)} on Invoice ${invoice.invoice_number} (Sale ID: ${saleId}).`, 
      connection
    );

    await connection.commit();
    res.json({ success: true, message: 'Payment recorded successfully.' });
  } catch (error) {
    await connection.rollback();
    res.status(500).json({ success: false, message: error.message });
  } finally {
    connection.release();
  }
};

// POST /api/invoices
exports.createInvoiceForSale = async (req, res) => {
  const { sale_id } = req.body;
  if (!sale_id) {
    return res.status(400).json({ success: false, message: 'Please provide sale_id.' });
  }

  const pool = db.getPool();
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // Check if invoice already exists
    const [existing] = await connection.query('SELECT * FROM invoices WHERE sale_id = ?', [sale_id]);
    if (existing.length > 0) {
      connection.release();
      return res.json({ success: true, message: 'Invoice already exists.', invoice: existing[0] });
    }

    // Fetch sale details
    const [sales] = await connection.query('SELECT payment_status, sale_date, amount_received, due_amount FROM sales WHERE id = ?', [sale_id]);
    if (sales.length === 0) {
      connection.release();
      return res.status(404).json({ success: false, message: 'Sale not found.' });
    }
    const sale = sales[0];

    // Generate Invoice
    const [maxRows] = await connection.query('SELECT MAX(id) AS max_id FROM invoices FOR UPDATE');
    const nextNum = (maxRows[0]?.max_id || 0) + 1;
    const year = new Date(sale.sale_date).getFullYear();
    const invoice_number = `TM-${year}-${String(nextNum).padStart(6, '0')}`;
    const public_token = require('crypto').randomBytes(16).toString('hex');
    
    let invStatus = 'UNPAID';
    if (sale.payment_status === 'Paid') {
      invStatus = 'PAID';
    } else if (sale.payment_status === 'Pending') {
      invStatus = 'PARTIALLY PAID';
    }

    const [invResult] = await connection.query(
      `INSERT INTO invoices (invoice_number, sale_id, public_token, status, created_at) 
       VALUES (?, ?, ?, ?, ?)`,
      [invoice_number, sale_id, public_token, invStatus, sale.sale_date]
    );

    const invoiceId = invResult.insertId;

    // Log initial payment in payment_history if amount_received > 0
    const amt_rec = parseFloat(sale.amount_received);
    if (amt_rec > 0) {
      await connection.query(
        `INSERT INTO payment_history (invoice_id, received_amount, remaining_amount, received_date, remarks, received_by) 
         VALUES (?, ?, ?, ?, ?, ?)`,
        [invoiceId, amt_rec, sale.due_amount, sale.sale_date, 'Initial payment collected at sale', req.user?.email || 'System']
      );
    }

    await connection.commit();
    res.status(201).json({ 
      success: true, 
      message: 'Invoice created successfully.', 
      invoiceId, 
      invoiceNumber: invoice_number, 
      publicToken: public_token 
    });
  } catch (error) {
    await connection.rollback();
    res.status(500).json({ success: false, message: error.message });
  } finally {
    connection.release();
  }
};

// POST /api/invoices/send-whatsapp
exports.sendWhatsApp = async (req, res) => {
  const { invoice_id, client_url } = req.body;
  if (!invoice_id) {
    return res.status(400).json({ success: false, message: 'Please provide invoice_id.' });
  }

  try {
    const details = await getInvoiceDetails('i.id = ?', [invoice_id]);
    if (!details) {
      return res.status(404).json({ success: false, message: 'Invoice not found.' });
    }

    const { invoice } = details;
    const rawPhone = invoice.customer_phone || '';
    let formattedPhone = rawPhone.replace(/\D/g, '');
    if (formattedPhone.length === 10) {
      formattedPhone = '91' + formattedPhone;
    }

    const saleDateStr = new Date(invoice.sale_date).toLocaleDateString('en-IN');
    const dueDateStr = invoice.payment_due_date ? new Date(invoice.payment_due_date).toLocaleDateString('en-IN') : 'N/A';
    const totalBillFormatted = invoice.total_bill.toFixed(2);
    const amountReceivedFormatted = invoice.amount_received.toFixed(2);
    const dueAmountFormatted = invoice.due_amount.toFixed(2);
    
    const publicUrl = `${client_url || 'http://localhost:5173'}/invoice/public/${invoice.public_token}`;

    const message = `Hello ${invoice.customer_name},\n\nThank you for purchasing from Thirumala Marketers.\n\nInvoice Number:\n${invoice.invoice_number}\n\nTotal Amount:\n₹${totalBillFormatted}\n\nAmount Paid:\n₹${amountReceivedFormatted}\n\nPending Amount:\n₹${dueAmountFormatted}\n\nDue Date:\n${dueDateStr}\n\nYou can view your invoice here:\n\n${publicUrl}\n\nThank you.\n\nThirumala Marketers`;

    const encodedText = encodeURIComponent(message);
    const whatsappUrl = `https://web.whatsapp.com/send?phone=${formattedPhone}&text=${encodedText}`;

    res.json({ success: true, whatsappUrl, message });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// GET /api/invoices/download/:id
exports.downloadInvoice = async (req, res) => {
  const { id } = req.params;
  try {
    let details = await getInvoiceDetails('i.id = ?', [id]);
    if (!details) {
      details = await getInvoiceDetails('i.sale_id = ?', [id]);
    }
    if (!details) {
      return res.status(404).json({ success: false, message: 'Invoice not found.' });
    }

    const { invoice, paymentHistory } = details;

    // Set Response Headers for Direct PDF Download
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="Invoice-${invoice.invoice_number}.pdf"`);

    const doc = new PDFDocument({
      size: 'A4',
      margin: 0
    });

    doc.pipe(res);

    // Background template image (contains header letterhead, branding, and watermark)
    const templatePath = path.join(__dirname, '../../frontend/public/invoice_template.png');
    if (fs.existsSync(templatePath)) {
      doc.image(templatePath, 0, 0, { width: 595.28, height: 841.89 });
    }

    // Standard Layout Margins and Content Area Setup
    const leftMargin = 41.25;
    const contentWidth = 512.78;

    // Billing starts below the divider line (225px in HTML maps to 168.75 pt)
    let y = 175;

    // 1. Customer Details (Left Column)
    doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#1e1b4b').text('BILLED TO (CUSTOMER DETAILS)', leftMargin, y);
    doc.font('Helvetica-Bold').fontSize(10.5).fillColor('#0f172a').text(invoice.customer_shop, leftMargin, y + 15);
    doc.font('Helvetica').fontSize(8.5).fillColor('#475569').text(`Owner: ${invoice.customer_name}`, leftMargin, y + 28);
    doc.text(`Contact: ${invoice.customer_phone}`, leftMargin, y + 39);
    doc.text(`Address: ${invoice.customer_address}`, leftMargin, y + 50);
    if (invoice.customer_gst && invoice.customer_gst !== 'Not Provided') {
      doc.font('Helvetica-Bold').fontSize(8).fillColor('#1e1b4b').text(`GSTIN: ${invoice.customer_gst}`, leftMargin, y + 63);
    }

    // 2. Invoice Metadata (Right Column)
    const rightColX = leftMargin + 256;
    doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#1e1b4b').text('INVOICE DETAILS & REFERENCE', rightColX, y);
    
    doc.font('Helvetica').fontSize(8.5).fillColor('#475569');
    doc.text('Invoice Number:', rightColX, y + 15);
    doc.font('Helvetica-Bold').fillColor('#0f172a').text(invoice.invoice_number, rightColX + 80, y + 15);

    doc.font('Helvetica').fillColor('#475569').text('Invoice Date:', rightColX, y + 28);
    doc.font('Helvetica-Bold').fillColor('#0f172a').text(new Date(invoice.created_at).toLocaleDateString('en-IN'), rightColX + 80, y + 28);

    if (invoice.payment_due_date) {
      doc.font('Helvetica').fillColor('#475569').text('Due Date:', rightColX, y + 41);
      doc.font('Helvetica-Bold').fillColor('#0f172a').text(new Date(invoice.payment_due_date).toLocaleDateString('en-IN'), rightColX + 80, y + 41);
    }

    doc.font('Helvetica').fillColor('#475569').text('Payment Status:', rightColX, y + 54);
    doc.font('Helvetica-Bold').fillColor(invoice.status === 'PAID' ? '#065f46' : '#991b1b').text(invoice.status, rightColX + 80, y + 54);

    // 3. Billed Items Table
    y = 265;
    doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#1e1b4b').text('BILLED PRODUCTS LIST', leftMargin, y);
    
    y += 12;
    // Table Header
    doc.rect(leftMargin, y, contentWidth, 18).fill('#f8fafc');
    doc.rect(leftMargin, y, contentWidth, 18).stroke('#cbd5e1');
    
    doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#334155');
    doc.text('S.No', leftMargin + 10, y + 5);
    doc.text('Item Description', leftMargin + 40, y + 5);
    doc.text('Brand', leftMargin + 220, y + 5);
    doc.text('Rate', leftMargin + 290, y + 5, { width: 45, align: 'right' });
    doc.text('Qty', leftMargin + 345, y + 5, { width: 30, align: 'center' });
    doc.text('Taxable Val', leftMargin + 380, y + 5, { width: 50, align: 'right' });
    doc.text('GST (18%)', leftMargin + 435, y + 5, { width: 40, align: 'right' });
    doc.text('Total', leftMargin + 480, y + 5, { width: 45, align: 'right' });

    y += 18;
    // Table Row
    doc.rect(leftMargin, y, contentWidth, 26).stroke('#e2e8f0');
    doc.font('Helvetica').fontSize(8).fillColor('#0f172a');
    doc.text('1', leftMargin + 10, y + 9);
    doc.font('Helvetica-Bold').text(invoice.product_name, leftMargin + 40, y + 5);
    if (invoice.remarks) {
      doc.font('Helvetica-Oblique').fontSize(7).fillColor('#64748b').text(`Note: ${invoice.remarks}`, leftMargin + 40, y + 15);
    }
    doc.font('Helvetica').fontSize(8).fillColor('#475569');
    doc.text(invoice.product_brand || 'Uncategorized', leftMargin + 220, y + 9);
    doc.text(`Rs. ${invoice.selling_price.toFixed(2)}`, leftMargin + 290, y + 9, { width: 45, align: 'right' });
    doc.text(invoice.quantity_sold.toString(), leftMargin + 345, y + 9, { width: 30, align: 'center' });
    doc.text(`Rs. ${invoice.subtotal.toFixed(2)}`, leftMargin + 380, y + 9, { width: 50, align: 'right' });
    doc.text(`Rs. ${invoice.gst_amount.toFixed(2)}`, leftMargin + 435, y + 9, { width: 40, align: 'right' });
    doc.font('Helvetica-Bold').fillColor('#0f172a');
    doc.text(`Rs. ${invoice.total_bill.toFixed(2)}`, leftMargin + 480, y + 9, { width: 45, align: 'right' });

    y += 26;
    // 4. Aggregates & Terms Section
    // Left: Bank/Policy Notes
    doc.font('Helvetica-Bold').fontSize(8).fillColor('#475569').text('Terms & Payment Information:', leftMargin, y + 15);
    doc.rect(leftMargin, y + 25, 240, 75).fill('#f8fafc');
    doc.rect(leftMargin, y + 25, 240, 75).stroke('#f1f5f9');
    
    doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#334155').text('Bank Account Transfer Details:', leftMargin + 10, y + 32);
    doc.font('Helvetica').fontSize(7).fillColor('#475569');
    doc.text('Bank: State Bank of India', leftMargin + 10, y + 42);
    doc.text('Branch: Nizamabad (Main Branch)', leftMargin + 10, y + 51);
    doc.text('A/c Name: THIRUMALA MARKETERS', leftMargin + 10, y + 60);
    doc.font('Helvetica-Bold').text('GSTIN ID: 36AOGPG9127A1Z9', leftMargin + 10, y + 69);
    doc.font('Helvetica-Oblique').fontSize(6.5).fillColor('#64748b').text('Please quote invoice ID for online UPI/NEFT transactions.', leftMargin + 10, y + 80);

    // Right: Summary Totals
    const sumX = leftMargin + 255;
    doc.rect(sumX, y + 15, 257, 85).fill('#f8fafc');
    doc.rect(sumX, y + 15, 257, 85).stroke('#f1f5f9');

    let sY = y + 22;
    doc.font('Helvetica').fontSize(7.5).fillColor('#475569');
    doc.text('Taxable Amount (Subtotal):', sumX + 15, sY);
    doc.text(`Rs. ${invoice.subtotal.toFixed(2)}`, sumX + 180, sY, { width: 60, align: 'right' });

    sY += 12;
    doc.text('GST (Inclusive 18%):', sumX + 15, sY);
    doc.text(`Rs. ${invoice.gst_amount.toFixed(2)}`, sumX + 180, sY, { width: 60, align: 'right' });

    sY += 14;
    doc.font('Helvetica-Bold').fontSize(8).fillColor('#0f172a');
    doc.text('Grand Total Bill Amount:', sumX + 15, sY);
    doc.text(`Rs. ${invoice.total_bill.toFixed(2)}`, sumX + 180, sY, { width: 60, align: 'right' });

    sY += 12;
    doc.fillColor('#065f46');
    doc.text('Total Amount Received:', sumX + 15, sY);
    doc.text(`Rs. ${invoice.amount_received.toFixed(2)}`, sumX + 180, sY, { width: 60, align: 'right' });

    sY += 12;
    doc.rect(sumX + 15, sY, 227, 0.5).fill('#cbd5e1');
    sY += 4;
    doc.font('Helvetica-Bold').fontSize(8.5).fillColor(invoice.due_amount > 0 ? '#991b1b' : '#065f46');
    doc.text('Remaining Due Balance:', sumX + 15, sY);
    doc.text(`Rs. ${invoice.due_amount.toFixed(2)}`, sumX + 180, sY, { width: 60, align: 'right' });

    y += 110;
    // 5. Payment Collections Timeline
    if (paymentHistory.length > 0) {
      doc.font('Helvetica-Bold').fontSize(8).fillColor('#475569').text('Payment Collections Statement Timeline:', leftMargin, y);
      y += 10;
      
      doc.rect(leftMargin, y, contentWidth, 14).fill('#f8fafc');
      doc.rect(leftMargin, y, contentWidth, 14).stroke('#e2e8f0');
      
      doc.font('Helvetica-Bold').fontSize(7).fillColor('#475569');
      doc.text('Collection Date', leftMargin + 10, y + 4);
      doc.text('Received Amount', leftMargin + 120, y + 4, { width: 80, align: 'right' });
      doc.text('Remaining Due', leftMargin + 220, y + 4, { width: 80, align: 'right' });
      doc.text('Method / Remarks', leftMargin + 320, y + 4);
      
      y += 14;
      doc.font('Helvetica').fontSize(7).fillColor('#334155');
      for (let i = 0; i < paymentHistory.length; i++) {
        const item = paymentHistory[i];
        doc.rect(leftMargin, y, contentWidth, 12).stroke('#f1f5f9');
        
        doc.text(new Date(item.received_date).toLocaleDateString('en-IN'), leftMargin + 10, y + 3);
        doc.font('Helvetica-Bold').fillColor('#065f46').text(`Rs. ${item.received_amount.toFixed(2)}`, leftMargin + 120, y + 3, { width: 80, align: 'right' });
        doc.font('Helvetica').fillColor('#475569').text(`Rs. ${item.remaining_amount.toFixed(2)}`, leftMargin + 220, y + 3, { width: 80, align: 'right' });
        doc.font('Helvetica-Oblique').text(item.remarks || 'Cash/UPI Collection', leftMargin + 320, y + 3);
        y += 12;
      }
    }

    // 6. Signatures and footing
    y = 730;
    doc.rect(leftMargin, y, contentWidth, 0.5).fill('#e2e8f0');
    
    y += 10;
    doc.font('Helvetica-Oblique').fontSize(7.5).fillColor('#94a3b8').text('This is a computer-generated billing statement.', leftMargin, y);
    
    const signX = 595.28 - 41.25 - 160;
    doc.rect(signX, y + 10, 160, 0.5).fill('#94a3b8');
    doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#475569').text('Authorized Signatory', signX, y + 15, { width: 160, align: 'center' });

    doc.end();
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
