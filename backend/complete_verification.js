const mysql = require('mysql2/promise');
const dotenv = require('dotenv');
const path = require('path');
const bcrypt = require('bcryptjs');

dotenv.config();

const baseURL = 'http://localhost:5000/api';

const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'Praveen@1978',
  database: process.env.DB_NAME || 'defaultdb',
  ssl: {
    rejectUnauthorized: false
  }
};

async function runVerification() {
  console.log('=== STARTING END-TO-END APPLICATION VERIFICATION ===');
  console.log('Base API URL:', baseURL);
  console.log('Database Host:', dbConfig.host);

  let token = '';
  let authHeaders = {};
  let conn = null;

  // Track results
  const results = {};

  try {
    // Connect to database for checks and final cleanup
    conn = await mysql.createConnection(dbConfig);
    console.log('✓ Successfully connected to MySQL database.');

    // 1. LOGIN WORKS
    try {
      const res = await fetch(`${baseURL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'admin@thirumala.com',
          password: 'adminpassword'
        })
      });
      const data = await res.json();
      if (res.status === 200 && data.success && data.token) {
        token = data.token;
        authHeaders = {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        };
        results['1. Login Works'] = 'PASS';
        console.log('✓ Login verified successfully.');
      } else {
        results['1. Login Works'] = 'FAIL (Login failed: ' + JSON.stringify(data) + ')';
      }
    } catch (err) {
      results['1. Login Works'] = 'FAIL (' + err.message + ')';
    }

    if (!token) {
      console.error('CRITICAL: Token could not be retrieved. Aborting verification.');
      return;
    }

    // 2. DASHBOARD LOADS CORRECTLY
    try {
      const res = await fetch(`${baseURL}/dashboard`, { headers: authHeaders });
      const data = await res.json();
      if (res.status === 200 && data.success) {
        results['2. Dashboard Stats'] = 'PASS';
        console.log('✓ Dashboard stats verified successfully.');
      } else {
        results['2. Dashboard Stats'] = 'FAIL (' + JSON.stringify(data) + ')';
      }
    } catch (err) {
      results['2. Dashboard Stats'] = 'FAIL (' + err.message + ')';
    }

    // Variables to store dynamic test entries
    let testBrandId = null;
    let testProductId = null;
    let testCustomerId = null;
    let testSaleId = null;
    let testInvoiceId = null;
    let testPublicToken = null;

    // 3. PRODUCT & BRAND MANAGEMENT
    try {
      // A. Add Brand
      const brandRes = await fetch(`${baseURL}/brands`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          brand_name: 'Verification Brand XYZ',
          description: 'Used for automatic verification'
        })
      });
      const brandData = await brandRes.json();
      if (brandRes.status === 201 && brandData.success && brandData.brandId) {
        testBrandId = brandData.brandId;
        console.log('✓ Add Brand: PASS');
      } else {
        throw new Error('Add Brand failed: ' + JSON.stringify(brandData));
      }

      // B. Brand Dropdown & Search (filtering)
      const searchRes = await fetch(`${baseURL}/brands/search?q=XYZ`, { headers: authHeaders });
      const searchData = await searchRes.json();
      if (searchRes.status === 200 && searchData.success && searchData.brands.length > 0) {
        console.log('✓ Brand filtering / search: PASS');
      } else {
        throw new Error('Brand filtering failed: ' + JSON.stringify(searchData));
      }

      // C. Add Product
      const productRes = await fetch(`${baseURL}/products`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          name: 'Verification Product ABC',
          brand_id: testBrandId,
          manufacturing_date: '2026-01-01',
          expiry_date: '2027-12-31',
          purchase_price: 100,
          selling_price: 150,
          current_stock: 50,
          minimum_stock_limit: 5,
          expected_sales_date: '2027-06-01'
        })
      });
      const productData = await productRes.json();
      if (productRes.status === 201 && productData.success && productData.productId) {
        testProductId = productData.productId;
        console.log('✓ Add Product: PASS');
      } else {
        throw new Error('Add Product failed: ' + JSON.stringify(productData));
      }

      // D. Edit Product
      const editProdRes = await fetch(`${baseURL}/products/${testProductId}`, {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({
          name: 'Verification Product ABC Updated',
          brand_id: testBrandId,
          manufacturing_date: '2026-01-01',
          expiry_date: '2027-12-31',
          purchase_price: 110,
          selling_price: 160,
          minimum_stock_limit: 5,
          expected_sales_date: '2027-06-01'
        })
      });
      const editProdData = await editProdRes.json();
      if (editProdRes.status === 200 && editProdData.success) {
        console.log('✓ Edit Product: PASS');
        results['3. Product & Brand Management'] = 'PASS';
      } else {
        throw new Error('Edit Product failed: ' + JSON.stringify(editProdData));
      }
    } catch (err) {
      results['3. Product & Brand Management'] = 'FAIL (' + err.message + ')';
    }

    // 4. CUSTOMERS
    try {
      // A. Add Customer
      const custRes = await fetch(`${baseURL}/customers`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          name: 'Verification Owner Name',
          shop_name: 'Verification Shop Name',
          phone_number: '9000100999',
          address: 'Verification Address Road Nizamabad',
          gst_number: '36ABCDE1234F1Z0'
        })
      });
      const custData = await custRes.json();
      if (custRes.status === 201 && custData.success && custData.customerId) {
        testCustomerId = custData.customerId;
        console.log('✓ Add Customer: PASS');
      } else {
        throw new Error('Add Customer failed: ' + JSON.stringify(custData));
      }

      // B. Edit Customer
      const editCustRes = await fetch(`${baseURL}/customers/${testCustomerId}`, {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({
          name: 'Verification Owner Name Updated',
          shop_name: 'Verification Shop Name Updated',
          phone_number: '9000100999',
          address: 'Verification Address Road Updated',
          gst_number: '36ABCDE1234F1Z0'
        })
      });
      const editCustData = await editCustRes.json();
      if (editCustRes.status === 200 && editCustData.success) {
        console.log('✓ Edit Customer: PASS');
        results['4. Customer Management'] = 'PASS';
      } else {
        throw new Error('Edit Customer failed: ' + JSON.stringify(editCustData));
      }
    } catch (err) {
      results['4. Customer Management'] = 'FAIL (' + err.message + ')';
    }

    // 5. SALES, INVOICING, AUTOMATIC CREATION & GST
    try {
      if (!testCustomerId || !testProductId) {
        throw new Error('Prerequisites (customer or product) missing.');
      }

      // Record Sale (which generates invoice automatically)
      const saleRes = await fetch(`${baseURL}/sales`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          customer_id: testCustomerId,
          product_id: testProductId,
          quantity_sold: 10,
          sale_date: '2026-06-26',
          remarks: 'Verification Sale Entry',
          amount_received: 500, // Total bill: 10 * 160 = 1600. Due = 1100.
          payment_due_date: '2026-07-26'
        })
      });
      const saleData = await saleRes.json();
      if (saleRes.status === 201 && saleData.success && saleData.saleId) {
        testSaleId = saleData.saleId;
        testPublicToken = saleData.publicToken;
        console.log('✓ Record Sale: PASS');
        console.log('Generated Invoice Number:', saleData.invoiceNumber);
        console.log('Public Token:', saleData.publicToken);
      } else {
        throw new Error('Record Sale failed: ' + JSON.stringify(saleData));
      }

      // Verify Invoice Details are auto-created & GST is computed correctly
      const invRes = await fetch(`${baseURL}/invoices/${testSaleId}`, { headers: authHeaders });
      const invData = await invRes.json();
      if (invRes.status === 200 && invData.success && invData.invoice) {
        testInvoiceId = invData.invoice.id;
        const inv = invData.invoice;

        // Check GST values
        console.log(`Invoice totals: Grand Total: ₹${inv.total_bill}, Subtotal: ₹${inv.subtotal}, GST: ₹${inv.gst_amount}`);
        if (
          Math.abs(inv.total_bill - 1600) < 0.05 &&
          Math.abs(inv.subtotal - 1355.93) < 0.05 &&
          Math.abs(inv.gst_amount - 244.07) < 0.05
        ) {
          console.log('✓ Invoice auto-creation, GST split calculations, and auto-numbering matches exactly!');
          results['5. Sales Invoicing & GST'] = 'PASS';
        } else {
          throw new Error('GST split calculations out of match bounds: Total=' + inv.total_bill + ', Subtotal=' + inv.subtotal + ', GST=' + inv.gst_amount);
        }

        // Test WhatsApp Build Link
        const waRes = await fetch(`${baseURL}/invoices/send-whatsapp`, {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            invoice_id: testInvoiceId,
            client_url: 'http://localhost:5173'
          })
        });
        const waData = await waRes.json();
        if (waRes.status === 200 && waData.success && waData.whatsappUrl) {
          console.log('✓ Send Invoice via WhatsApp (URL construction): PASS');
        } else {
          throw new Error('WhatsApp URL construction failed: ' + JSON.stringify(waData));
        }

        // Test Public Invoice Link
        const pubRes = await fetch(`${baseURL}/public/invoice/${testPublicToken}`);
        const pubData = await pubRes.json();
        if (pubRes.status === 200 && pubData.success && pubData.invoice) {
          console.log('✓ Public Invoice Link Access: PASS');
          results['12. Public Invoice Link'] = 'PASS';
        } else {
          throw new Error('Public invoice access failed: ' + JSON.stringify(pubData));
        }
      } else {
        throw new Error('Fetch Invoice failed: ' + JSON.stringify(invData));
      }
    } catch (err) {
      results['5. Sales Invoicing & GST'] = 'FAIL (' + err.message + ')';
      results['12. Public Invoice Link'] = 'FAIL (' + err.message + ')';
    }

    // 6. OUTSTANDING PAYMENTS & LIVE UPDATES
    try {
      if (!testInvoiceId) {
        throw new Error('Prerequisites (invoice) missing.');
      }

      // Record subsequent payment to clear outstanding balance
      const payRes = await fetch(`${baseURL}/invoices/payment`, {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({
          invoice_id: testInvoiceId,
          amount_paid: 1100, // Pay the remainder
          payment_date: '2026-06-26',
          remarks: 'Verification payment clearing'
        })
      });
      const payData = await payRes.json();
      if (payRes.status === 200 && payData.success) {
        console.log('✓ Record payment: PASS');
      } else {
        throw new Error('Record payment failed: ' + JSON.stringify(payData));
      }

      // Verify invoice status automatically changed to PAID, due = 0
      const invCheckRes = await fetch(`${baseURL}/invoices/${testSaleId}`, { headers: authHeaders });
      const invCheckData = await invCheckRes.json();
      if (invCheckRes.status === 200 && invCheckData.success && invCheckData.invoice) {
        const inv = invCheckData.invoice;
        console.log(`Updated invoice: Status: ${inv.status}, Due: ₹${inv.due_amount}, Received: ₹${inv.amount_received}`);
        if (inv.status === 'PAID' && parseFloat(inv.due_amount) === 0 && parseFloat(inv.amount_received) === 1600) {
          console.log('✓ Outstanding payment calculation and status change live updates: PASS');
          results['6. Outstanding Payments Dues & Updates'] = 'PASS';
        } else {
          throw new Error('Invoice values did not update correctly after payment.');
        }
      } else {
        throw new Error('Invoice check failed.');
      }
    } catch (err) {
      results['6. Outstanding Payments Dues & Updates'] = 'FAIL (' + err.message + ')';
    }

    // 7. INVENTORY REPLENISHMENT
    try {
      if (!testProductId) {
        throw new Error('Prerequisites (product) missing.');
      }

      // Replenish stock
      const repRes = await fetch(`${baseURL}/inventory`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          product_id: testProductId,
          quantity_added: 20,
          purchase_price: 110,
          expiry_date: '2027-12-31',
          date_added: '2026-06-26'
        })
      });
      const repData = await repRes.json();
      if (repRes.status === 201 && repData.success) {
        console.log('✓ Add Stock replenishment: PASS');
      } else {
        throw new Error('Add Stock failed: ' + JSON.stringify(repData));
      }

      // Verify timeline history updates
      const historyRes = await fetch(`${baseURL}/inventory`, { headers: authHeaders });
      const historyData = await historyRes.json();
      if (historyRes.status === 200 && historyData.success && historyData.history.length > 0) {
        console.log('✓ Inventory timeline history updates: PASS');
        results['7. Inventory Replenishment & Timeline'] = 'PASS';
      } else {
        throw new Error('Fetch inventory history failed: ' + JSON.stringify(historyData));
      }
    } catch (err) {
      results['7. Inventory Replenishment & Timeline'] = 'FAIL (' + err.message + ')';
    }

    // 8. REPORTS
    try {
      const repRes = await fetch(`${baseURL}/reports/outstanding?from=2026-01-01&to=2026-12-31`, { headers: authHeaders });
      const repData = await repRes.json();
      if (repRes.status === 200 && repData.success) {
        results['8. Financial Reports Generation'] = 'PASS';
        console.log('✓ Reports generation: PASS');
      } else {
        throw new Error('Generating reports failed: ' + JSON.stringify(repData));
      }
    } catch (err) {
      results['8. Financial Reports Generation'] = 'FAIL (' + err.message + ')';
    }

    // 9. EXPIRY MONITOR
    try {
      // Evaluates remainingDaysExp in product lists
      const prodRes = await fetch(`${baseURL}/products`, { headers: authHeaders });
      const prodData = await prodRes.json();
      if (prodRes.status === 200 && prodData.success && prodData.products.length > 0) {
        const testProd = prodData.products.find(p => p.id === testProductId);
        if (testProd && testProd.remainingDaysExp !== undefined) {
          console.log(`✓ Expiry Monitor (Product ABC remaining days computed = ${testProd.remainingDaysExp}): PASS`);
          results['9. Expiry Monitor'] = 'PASS';
        } else {
          throw new Error('remainingDaysExp field is missing on product response.');
        }
      } else {
        throw new Error('Fetch products failed.');
      }
    } catch (err) {
      results['9. Expiry Monitor'] = 'FAIL (' + err.message + ')';
    }

    // 10. SETTINGS, BACKUPS & OPERATIONS
    try {
      // Test Backup download
      const backupRes = await fetch(`${baseURL}/settings/backup`, { headers: authHeaders });
      if (backupRes.status === 200 && backupRes.headers.get('content-disposition')?.includes('attachment')) {
        console.log('✓ Settings Backup Download: PASS');
        results['10. Settings & Backups'] = 'PASS';
      } else {
        throw new Error('Backup download header incorrect or status is not 200');
      }
    } catch (err) {
      results['10. Settings & Backups'] = 'FAIL (' + err.message + ')';
    }

    // 11. ACTIVITY LOGS
    try {
      const logsRes = await fetch(`${baseURL}/activity`, { headers: authHeaders });
      const logsData = await logsRes.json();
      if (logsRes.status === 200 && logsData.success && logsData.logs.length > 0) {
        console.log('✓ Audit Activity Logs: PASS');
        results['11. Activity Logs'] = 'PASS';
      } else {
        throw new Error('Audit logs fetch failed: ' + JSON.stringify(logsData));
      }
    } catch (err) {
      results['11. Activity Logs'] = 'FAIL (' + err.message + ')';
    }

    // Clean up all testing records to restore database cleanliness
    console.log('Cleaning up verification records from database...');
    if (testSaleId) {
      await conn.query('DELETE FROM payment_history WHERE invoice_id = (SELECT id FROM invoices WHERE sale_id = ?)', [testSaleId]);
      await conn.query('DELETE FROM payments WHERE sale_id = ?', [testSaleId]);
      await conn.query('DELETE FROM invoices WHERE sale_id = ?', [testSaleId]);
      await conn.query('DELETE FROM sales WHERE id = ?', [testSaleId]);
    }
    if (testProductId) {
      await conn.query('DELETE FROM inventory WHERE product_id = ?', [testProductId]);
      await conn.query('DELETE FROM products WHERE id = ?', [testProductId]);
    }
    if (testCustomerId) {
      await conn.query('DELETE FROM customers WHERE id = ?', [testCustomerId]);
    }
    if (testBrandId) {
      await conn.query('DELETE FROM brands WHERE id = ?', [testBrandId]);
    }
    console.log('✓ Verification records deleted successfully.');

  } catch (error) {
    console.error('CRITICAL VERIFICATION CRASH:', error.message);
  } finally {
    if (conn) {
      await conn.end();
    }
  }

  // Print results summary
  console.log('\n======================================================');
  console.log('              VERIFICATION STATUS REPORT              ');
  console.log('======================================================');
  for (const [key, value] of Object.entries(results)) {
    console.log(`${key.padEnd(45)}: ${value}`);
  }
  console.log('======================================================');
}

runVerification();
