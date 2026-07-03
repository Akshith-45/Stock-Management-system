const db = require('../config/db');

async function rebuildInvoicePaymentHistory(saleId, connection = db) {
  // 1. Get the invoice
  const [invs] = await connection.query('SELECT id, created_at FROM invoices WHERE sale_id = ?', [saleId]);
  if (invs.length === 0) return;
  const invoiceId = invs[0].id;

  // 2. Fetch corresponding sale and all its payments ordered by date, id
  const [sales] = await connection.query('SELECT total_bill, sale_date, payment_status, amount_received FROM sales WHERE id = ?', [saleId]);
  if (sales.length === 0) return;
  const sale = sales[0];

  const [pays] = await connection.query('SELECT amount_paid, payment_date, remarks FROM payments WHERE sale_id = ? ORDER BY payment_date ASC, id ASC', [saleId]);

  // 3. Clear existing history for this invoice
  await connection.query('DELETE FROM payment_history WHERE invoice_id = ?', [invoiceId]);

  // 4. Rebuild from payments
  let currentReceived = 0;
  const totalBill = parseFloat(sale.total_bill);
  
  for (const pay of pays) {
    const amt = parseFloat(pay.amount_paid);
    currentReceived += amt;
    const remaining = Math.max(0, totalBill - currentReceived);
    await connection.query(
      `INSERT INTO payment_history (invoice_id, received_amount, remaining_amount, received_date, remarks, received_by) 
       VALUES (?, ?, ?, ?, ?, ?)`,
      [invoiceId, amt, remaining, pay.payment_date, pay.remarks, 'System']
    );
  }

  // 5. Update invoice status and balances
  let invStatus = 'UNPAID';
  if (sale.payment_status === 'Paid') {
    invStatus = 'PAID';
  } else if (sale.payment_status === 'Pending') {
    invStatus = 'PARTIALLY PAID';
  }
  const pendingAmount = Math.max(0, totalBill - currentReceived);
  const finalPendingAmount = pendingAmount <= 0.01 ? 0 : pendingAmount;
  await connection.query(
    `UPDATE invoices 
     SET status = ?, received_amount = ?, pending_amount = ? 
     WHERE id = ?`, 
    [invStatus, currentReceived, finalPendingAmount, invoiceId]
  );
}

module.exports = {
  rebuildInvoicePaymentHistory
};
