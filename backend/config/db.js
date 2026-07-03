const mysql = require('mysql2/promise');
const dotenv = require('dotenv');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

dotenv.config();

let pool = null;
let isConnected = false;

const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'Praveen@1978',
  database: process.env.DB_NAME || 'defaultdb',
};

async function testAndInitConnection(config = dbConfig) {
  try {
    console.log(`Connecting to database ${config.database} on ${config.host}:${config.port}...`);
    
    // First establish connection
    const connection = await mysql.createConnection({
      host: config.host,
      port: config.port,
      user: config.user,
      password: config.password,
      database: config.database,
      ssl: {
        rejectUnauthorized: false
      }
    });

    console.log('Database connection successful! Initializing tables...');
    await connection.end();

    // Create pool
    pool = mysql.createPool({
      host: config.host,
      port: config.port,
      user: config.user,
      password: config.password,
      database: config.database,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      ssl: {
        rejectUnauthorized: false
      }
    });

    isConnected = true;

    // Run migrations
    await createTables();
    await seedData();

    // Write updated config to .env file to persist it
    updateEnvFile(config);

    return { success: true, message: 'Database connected and initialized successfully.' };
  } catch (error) {
    console.error('Database connection / initialization failed:', error.message);
    isConnected = false;
    pool = null;
    return { success: false, message: error.message };
  }
}

function updateEnvFile(config) {
  const envPath = path.join(__dirname, '../.env');
  const envContent = `PORT=${process.env.PORT || 5000}
JWT_SECRET=${process.env.JWT_SECRET || 'thirumala_marketers_super_secret_key_12345'}
DB_HOST=${config.host}
DB_PORT=${config.port}
DB_USER=${config.user}
DB_PASSWORD=${config.password}
DB_NAME=${config.database}
`;
  fs.writeFileSync(envPath, envContent);
}

async function createTables() {
  if (!pool) return;

  const queries = [
    // Settings table
    `CREATE TABLE IF NOT EXISTS settings (
      id INT AUTO_INCREMENT PRIMARY KEY,
      key_name VARCHAR(50) UNIQUE NOT NULL,
      key_value VARCHAR(255) NOT NULL
    )`,

    // Users table
    `CREATE TABLE IF NOT EXISTS users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      email VARCHAR(100) UNIQUE NOT NULL,
      password VARCHAR(255) NOT NULL,
      role VARCHAR(20) DEFAULT 'admin',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )`,

    // Brands table
    `CREATE TABLE IF NOT EXISTS brands (
      id INT AUTO_INCREMENT PRIMARY KEY,
      brand_name VARCHAR(100) UNIQUE NOT NULL,
      description TEXT DEFAULT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )`,

    // Products table
    `CREATE TABLE IF NOT EXISTS products (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(150) NOT NULL,
      brand_id INT NOT NULL,
      manufacturing_date DATE NOT NULL,
      expiry_date DATE NOT NULL,
      purchase_price DECIMAL(10, 2) NOT NULL,
      selling_price DECIMAL(10, 2) NOT NULL,
      current_stock INT NOT NULL DEFAULT 0,
      minimum_stock_limit INT NOT NULL DEFAULT 10,
      expected_sales_date DATE NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (brand_id) REFERENCES brands(id) ON DELETE RESTRICT
    )`,

    // Inventory history table
    `CREATE TABLE IF NOT EXISTS inventory (
      id INT AUTO_INCREMENT PRIMARY KEY,
      product_id INT NOT NULL,
      quantity_added INT NOT NULL,
      purchase_price DECIMAL(10, 2) NOT NULL,
      expiry_date DATE NOT NULL,
      date_added DATE NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    )`,

    // Customers table
    `CREATE TABLE IF NOT EXISTS customers (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      shop_name VARCHAR(150) NOT NULL,
      phone_number VARCHAR(20) NOT NULL,
      address TEXT NOT NULL,
      gst_number VARCHAR(20) DEFAULT NULL,
      notes TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )`,

    // Sales table
    `CREATE TABLE IF NOT EXISTS sales (
      id INT AUTO_INCREMENT PRIMARY KEY,
      customer_id INT NOT NULL,
      product_id INT NOT NULL,
      quantity_sold INT NOT NULL,
      sale_date DATE NOT NULL,
      remarks VARCHAR(255) DEFAULT NULL,
      amount_received DECIMAL(10, 2) DEFAULT 0.00,
      due_amount DECIMAL(10, 2) DEFAULT 0.00,
      total_bill DECIMAL(10, 2) DEFAULT 0.00,
      payment_status VARCHAR(20) DEFAULT 'Paid',
      payment_due_date DATE DEFAULT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    )`,

    // Payments table
    `CREATE TABLE IF NOT EXISTS payments (
      id INT AUTO_INCREMENT PRIMARY KEY,
      sale_id INT NOT NULL,
      amount_paid DECIMAL(10, 2) NOT NULL,
      payment_date DATE NOT NULL,
      remarks VARCHAR(255) DEFAULT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE
    )`,

    // Notifications table
    `CREATE TABLE IF NOT EXISTS notifications (
      id INT AUTO_INCREMENT PRIMARY KEY,
      message VARCHAR(255) NOT NULL,
      type VARCHAR(50) NOT NULL,
      product_id INT DEFAULT NULL,
      sale_id INT DEFAULT NULL,
      customer_id INT DEFAULT NULL,
      is_read BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
      FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE,
      FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
    )`,

    // Activity log table
    `CREATE TABLE IF NOT EXISTS activity_log (
      id INT AUTO_INCREMENT PRIMARY KEY,
      description VARCHAR(255) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`,

    // Invoices table
    `CREATE TABLE IF NOT EXISTS invoices (
      id INT AUTO_INCREMENT PRIMARY KEY,
      invoice_number VARCHAR(50) UNIQUE NOT NULL,
      sale_id INT NOT NULL UNIQUE,
      customer_id INT NOT NULL,
      product_id INT NOT NULL,
      customer_phone VARCHAR(20) DEFAULT NULL,
      customer_gst VARCHAR(20) DEFAULT NULL,
      business_gst VARCHAR(20) DEFAULT NULL,
      invoice_date DATE NOT NULL,
      due_date DATE DEFAULT NULL,
      subtotal DECIMAL(10, 2) NOT NULL,
      gst_amount DECIMAL(10, 2) NOT NULL,
      grand_total DECIMAL(10, 2) NOT NULL,
      received_amount DECIMAL(10, 2) DEFAULT 0.00,
      pending_amount DECIMAL(10, 2) DEFAULT 0.00,
      status VARCHAR(50) NOT NULL DEFAULT 'UNPAID',
      public_token VARCHAR(100) UNIQUE NOT NULL,
      pdf_path VARCHAR(255) DEFAULT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE,
      FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    )`,

    // Payment history table
    `CREATE TABLE IF NOT EXISTS payment_history (
      id INT AUTO_INCREMENT PRIMARY KEY,
      invoice_id INT NOT NULL,
      received_amount DECIMAL(10, 2) NOT NULL,
      remaining_amount DECIMAL(10, 2) NOT NULL,
      received_date DATE NOT NULL,
      remarks VARCHAR(255) DEFAULT NULL,
      received_by VARCHAR(100) DEFAULT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE
    )`
  ];

  for (const query of queries) {
    await pool.query(query);
  }

  await migrateBrands();
  await migrateSalesAndPayments();
  await migrateInvoicesAndPaymentHistory();
}

async function migrateBrands() {
  try {
    // 1. Check if column 'brand' exists in 'products' table
    const [columns] = await pool.query("SHOW COLUMNS FROM products LIKE 'brand'");
    if (columns && columns.length > 0) {
      console.log('Legacy "brand" column found. Initiating brand table migration...');

      // 2. Ensure brands table is created (it was already in queries, but let's be safe)
      await pool.query(`
        CREATE TABLE IF NOT EXISTS brands (
          id INT AUTO_INCREMENT PRIMARY KEY,
          brand_name VARCHAR(100) UNIQUE NOT NULL,
          description TEXT DEFAULT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        )
      `);

      // 3. Extract unique brands
      const [products] = await pool.query("SELECT DISTINCT brand FROM products WHERE brand IS NOT NULL AND brand != ''");
      
      // 4. Insert into brands
      for (const p of products) {
        await pool.query("INSERT IGNORE INTO brands (brand_name) VALUES (?)", [p.brand.trim()]);
      }

      // 5. Add brand_id column to products
      const [hasBrandId] = await pool.query("SHOW COLUMNS FROM products LIKE 'brand_id'");
      if (!hasBrandId || hasBrandId.length === 0) {
        await pool.query("ALTER TABLE products ADD COLUMN brand_id INT DEFAULT NULL");
      }

      // 6. Update products brand_id
      await pool.query("UPDATE products p JOIN brands b ON p.brand = b.brand_name SET p.brand_id = b.id");

      // 7. Handle any null brand_id (e.g. empty brand products)
      // Create a default brand 'Uncategorized' if needed
      const [nullProducts] = await pool.query("SELECT id FROM products WHERE brand_id IS NULL");
      if (nullProducts && nullProducts.length > 0) {
        await pool.query("INSERT IGNORE INTO brands (brand_name, description) VALUES (?, ?)", ['Uncategorized', 'Default brand for unmapped items']);
        const [defaultBrand] = await pool.query("SELECT id FROM brands WHERE brand_name = 'Uncategorized'");
        if (defaultBrand && defaultBrand.length > 0) {
          await pool.query("UPDATE products SET brand_id = ? WHERE brand_id IS NULL", [defaultBrand[0].id]);
        }
      }

      // 8. Modify brand_id to be NOT NULL
      await pool.query("ALTER TABLE products MODIFY COLUMN brand_id INT NOT NULL");

      // 9. Add foreign key constraint
      try {
        await pool.query("ALTER TABLE products ADD CONSTRAINT fk_products_brand FOREIGN KEY (brand_id) REFERENCES brands(id) ON DELETE RESTRICT");
      } catch (err) {
        // FK might already exist, ignore error
      }

      // 10. Drop legacy brand column
      await pool.query("ALTER TABLE products DROP COLUMN brand");
      console.log('Brand table migration completed successfully!');
    }
  } catch (error) {
    console.error('Migration failed:', error.message);
  }
}

async function migrateSalesAndPayments() {
  try {
    // 1. Check if column 'amount_received' exists in 'sales'
    const [salesCols] = await pool.query("SHOW COLUMNS FROM sales LIKE 'amount_received'");
    if (salesCols.length === 0) {
      console.log('Adding financial columns to sales table...');
      await pool.query("ALTER TABLE sales ADD COLUMN amount_received DECIMAL(10, 2) DEFAULT 0.00");
      await pool.query("ALTER TABLE sales ADD COLUMN due_amount DECIMAL(10, 2) DEFAULT 0.00");
      await pool.query("ALTER TABLE sales ADD COLUMN total_bill DECIMAL(10, 2) DEFAULT 0.00");
      await pool.query("ALTER TABLE sales ADD COLUMN payment_status VARCHAR(20) DEFAULT 'Paid'");
      await pool.query("ALTER TABLE sales ADD COLUMN payment_due_date DATE DEFAULT NULL");
      await pool.query("ALTER TABLE sales ADD COLUMN updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP");
      
      // Update existing records: total_bill = quantity_sold * products.selling_price
      console.log('Migrating existing sales records to financial model...');
      await pool.query(`
        UPDATE sales s 
        JOIN products p ON s.product_id = p.id 
        SET s.total_bill = s.quantity_sold * p.selling_price, 
            s.amount_received = s.quantity_sold * p.selling_price, 
            s.due_amount = 0.00, 
            s.payment_status = 'Paid'
      `);
      console.log('Sales table financial migration completed.');
    }

    // 2. Check if columns exist in 'notifications'
    const [notifSaleCol] = await pool.query("SHOW COLUMNS FROM notifications LIKE 'sale_id'");
    if (notifSaleCol.length === 0) {
      console.log('Adding sale_id to notifications table...');
      await pool.query("ALTER TABLE notifications ADD COLUMN sale_id INT DEFAULT NULL");
      try {
        await pool.query("ALTER TABLE notifications ADD CONSTRAINT fk_notifications_sale FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE");
      } catch (err) {
        console.error('Failed to add fk_notifications_sale:', err.message);
      }
    }

    const [notifCustCol] = await pool.query("SHOW COLUMNS FROM notifications LIKE 'customer_id'");
    if (notifCustCol.length === 0) {
      console.log('Adding customer_id to notifications table...');
      await pool.query("ALTER TABLE notifications ADD COLUMN customer_id INT DEFAULT NULL");
      try {
        await pool.query("ALTER TABLE notifications ADD CONSTRAINT fk_notifications_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE");
      } catch (err) {
        console.error('Failed to add fk_notifications_customer:', err.message);
      }
    }
  } catch (error) {
    console.error('migrateSalesAndPayments failed:', error.message);
  }
}

async function migrateInvoicesAndPaymentHistory() {
  try {
    // 0. Check if customer_id exists in invoices. If not, recreate the table to match the new schema
    const [tableExists] = await pool.query("SHOW TABLES LIKE 'invoices'");
    if (tableExists.length > 0) {
      const [columns] = await pool.query("SHOW COLUMNS FROM invoices LIKE 'customer_id'");
      if (columns.length === 0) {
        console.log('Old invoices schema detected. Dropping invoices and payment_history tables to recreate with complete schema...');
        await pool.query("DROP TABLE IF EXISTS payment_history");
        await pool.query("DROP TABLE IF EXISTS invoices");
        
        // Recreate invoices table
        await pool.query(`CREATE TABLE invoices (
          id INT AUTO_INCREMENT PRIMARY KEY,
          invoice_number VARCHAR(50) UNIQUE NOT NULL,
          sale_id INT NOT NULL UNIQUE,
          customer_id INT NOT NULL,
          product_id INT NOT NULL,
          customer_phone VARCHAR(20) DEFAULT NULL,
          customer_gst VARCHAR(20) DEFAULT NULL,
          business_gst VARCHAR(20) DEFAULT NULL,
          invoice_date DATE NOT NULL,
          due_date DATE DEFAULT NULL,
          subtotal DECIMAL(10, 2) NOT NULL,
          gst_amount DECIMAL(10, 2) NOT NULL,
          grand_total DECIMAL(10, 2) NOT NULL,
          received_amount DECIMAL(10, 2) DEFAULT 0.00,
          pending_amount DECIMAL(10, 2) DEFAULT 0.00,
          status VARCHAR(50) NOT NULL DEFAULT 'UNPAID',
          public_token VARCHAR(100) UNIQUE NOT NULL,
          pdf_path VARCHAR(255) DEFAULT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE,
          FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
          FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
        )`);

        // Recreate payment_history table
        await pool.query(`CREATE TABLE payment_history (
          id INT AUTO_INCREMENT PRIMARY KEY,
          invoice_id INT NOT NULL,
          received_amount DECIMAL(10, 2) NOT NULL,
          remaining_amount DECIMAL(10, 2) NOT NULL,
          received_date DATE NOT NULL,
          remarks VARCHAR(255) DEFAULT NULL,
          received_by VARCHAR(100) DEFAULT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE
        )`);
        console.log('Tables recreated successfully.');
      }
    }

    const [sales] = await pool.query(
      `SELECT s.*, c.phone_number AS customer_phone, c.gst_number AS customer_gst 
       FROM sales s 
       JOIN customers c ON s.customer_id = c.id
       LEFT JOIN invoices i ON s.id = i.sale_id 
       WHERE i.id IS NULL`
    );
    
    if (sales.length > 0) {
      console.log(`Backfilling invoices for ${sales.length} sales...`);
      for (const sale of sales) {
        // 1. Backfill initial payment into payments table if amount_received > 0 and no payment exists yet
        const amt_rec = parseFloat(sale.amount_received);
        if (amt_rec > 0) {
          const [existingPays] = await pool.query("SELECT id FROM payments WHERE sale_id = ?", [sale.id]);
          if (existingPays.length === 0) {
            await pool.query(
              `INSERT INTO payments (sale_id, amount_paid, payment_date, remarks) 
               VALUES (?, ?, ?, ?)`,
               [sale.id, amt_rec, sale.sale_date, 'Initial payment collected at sale']
            );
          }
        }

        // Lock/get next ID
        const [maxRows] = await pool.query('SELECT MAX(id) AS max_id FROM invoices');
        const nextNum = (maxRows[0]?.max_id || 0) + 1;
        const year = new Date(sale.sale_date).getFullYear();
        const invoice_number = `TM-${year}-${String(nextNum).padStart(6, '0')}`;
        const public_token = require('crypto').randomBytes(16).toString('hex');
        
        let status = 'UNPAID';
        if (sale.payment_status === 'Paid') {
          status = 'PAID';
        } else if (sale.payment_status === 'Pending') {
          status = 'PARTIALLY PAID';
        }

        const grand_total = parseFloat(sale.total_bill);
        const subtotal = grand_total / 1.18;
        const gst_amount = grand_total - subtotal;
        const pending_amount = parseFloat(sale.due_amount);
        
        const [result] = await pool.query(
          `INSERT INTO invoices (
             invoice_number, sale_id, customer_id, product_id, customer_phone, customer_gst, business_gst, 
             invoice_date, due_date, subtotal, gst_amount, grand_total, received_amount, pending_amount, status, public_token, created_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            invoice_number, 
            sale.id, 
            sale.customer_id, 
            sale.product_id, 
            sale.customer_phone || null, 
            sale.customer_gst || null, 
            '36AOGPG9127A1Z9', 
            sale.sale_date, 
            sale.payment_status === 'Paid' ? null : sale.payment_due_date,
            subtotal,
            gst_amount,
            grand_total,
            amt_rec,
            pending_amount,
            status,
            public_token,
            sale.sale_date
          ]
        );
        
        const invoiceId = result.insertId;
        
        // Populate payment history from payments table
        const [pays] = await pool.query("SELECT amount_paid, payment_date, remarks FROM payments WHERE sale_id = ? ORDER BY payment_date ASC, id ASC", [sale.id]);
        let accumulated = 0;
        for (const pay of pays) {
          const amt = parseFloat(pay.amount_paid);
          accumulated += amt;
          const remaining = Math.max(0, grand_total - accumulated);
          await pool.query(
            `INSERT INTO payment_history (invoice_id, received_amount, remaining_amount, received_date, remarks, received_by) 
             VALUES (?, ?, ?, ?, ?, ?)`,
            [invoiceId, amt, remaining, pay.payment_date, pay.remarks, 'System']
          );
        }
      }
      console.log('Invoices backfill migration complete.');
    }
  } catch (error) {
    console.error('migrateInvoicesAndPaymentHistory failed:', error.message);
  }
}


async function seedData() {
  if (!pool) return;

  // 1. Seed Business Name
  const [settings] = await pool.query('SELECT * FROM settings WHERE key_name = ?', ['business_name']);
  if (settings.length === 0) {
    await pool.query('INSERT INTO settings (key_name, key_value) VALUES (?, ?)', ['business_name', 'Thirumala Marketers']);
    console.log('Seeded default business name: Thirumala Marketers');
  }

  // 2. Seed Default User
  const [users] = await pool.query('SELECT * FROM users WHERE email = ?', ['admin@thirumala.com']);
  if (users.length === 0) {
    const hashedPassword = await bcrypt.hash('adminpassword', 10);
    await pool.query('INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)', [
      'Administrator',
      'admin@thirumala.com',
      hashedPassword,
      'admin'
    ]);
    console.log('Seeded default admin user: email="admin@thirumala.com", password="adminpassword"');
  }

  // 3. Seed Default Activity
  const [logs] = await pool.query('SELECT * FROM activity_log');
  if (logs.length === 0) {
    await pool.query('INSERT INTO activity_log (description) VALUES (?)', ['System initialized and ready.']);
    console.log('Seeded initial activity log entry.');
  }
}

// Export queries function as utility
async function query(sql, params) {
  if (!pool) {
    throw new Error('Database is not connected. Please configure connection first.');
  }
  const [results] = await pool.query(sql, params);
  return results;
}

module.exports = {
  testAndInitConnection,
  query,
  getPool: () => pool,
  getIsConnected: () => isConnected,
  dbConfig
};
