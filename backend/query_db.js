const db = require('./config/db');

(async () => {
  try {
    const success = await db.testAndInitConnection();
    if (!success.success) {
      console.error('Connection failed:', success.message);
      return;
    }
    console.log('Connected!');
    
    const invoices = await db.query('SELECT * FROM invoices');
    console.log('INVOICES:', invoices);
  } catch (err) {
    console.error('Error running queries:', err.message);
  } finally {
    process.exit(0);
  }
})();
