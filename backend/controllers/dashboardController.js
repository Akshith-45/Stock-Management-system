const db = require('../config/db');

exports.getDashboardData = async (req, res) => {
  try {
    if (!db.getIsConnected()) {
      return res.status(503).json({ 
        success: false, 
        message: 'Database is not connected.' 
      });
    }

    const todayStr = new Date().toISOString().split('T')[0];

    // 1. Fetch KPI Cards
    const [totalProductsRes] = await db.getPool().query('SELECT COUNT(*) AS count FROM products');
    const [totalStockRes] = await db.getPool().query('SELECT COALESCE(SUM(current_stock), 0) AS count FROM products');
    const [lowStockRes] = await db.getPool().query('SELECT COUNT(*) AS count FROM products WHERE current_stock <= minimum_stock_limit');
    
    const [expiring30Res] = await db.getPool().query(
      'SELECT COUNT(*) AS count FROM products WHERE expiry_date > ? AND expiry_date <= DATE_ADD(?, INTERVAL 30 DAY)',
      [todayStr, todayStr]
    );
    const [expiredRes] = await db.getPool().query('SELECT COUNT(*) AS count FROM products WHERE expiry_date <= ?', [todayStr]);
    const [totalCustomersRes] = await db.getPool().query('SELECT COUNT(*) AS count FROM customers');
    
    const [soldTodayRes] = await db.getPool().query(
      'SELECT COALESCE(SUM(quantity_sold), 0) AS count FROM sales WHERE sale_date = ?',
      [todayStr]
    );

    // Expected Sales This Week: sum of daily sales targets multiplied by 7 days
    const productsForExpected = await db.query(
      `SELECT current_stock, expected_sales_date FROM products 
       WHERE current_stock > 0 AND expected_sales_date > ?`,
      [todayStr]
    );
    let expectedSalesThisWeek = 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    productsForExpected.forEach(p => {
      const estDate = new Date(p.expected_sales_date);
      estDate.setHours(0, 0, 0, 0);
      const remainingDays = Math.ceil((estDate - today) / (1000 * 60 * 60 * 24));
      if (remainingDays > 0) {
        expectedSalesThisWeek += (p.current_stock / remainingDays) * 7;
      }
    });
    expectedSalesThisWeek = Math.round(expectedSalesThisWeek);

    // New Financial KPI Queries
    const [outstandingAmountRes] = await db.getPool().query("SELECT COALESCE(SUM(due_amount), 0) AS count FROM sales");
    const [pendingCustomersRes] = await db.getPool().query("SELECT COUNT(DISTINCT customer_id) AS count FROM sales WHERE payment_status IN ('Pending', 'Unpaid')");
    const [todayCollectionsRes] = await db.getPool().query("SELECT COALESCE(SUM(amount_paid), 0) AS count FROM payments WHERE payment_date = ?", [todayStr]);
    const [todayDueRes] = await db.getPool().query("SELECT COALESCE(SUM(due_amount), 0) AS count FROM sales WHERE payment_due_date = ? AND payment_status IN ('Pending', 'Unpaid')", [todayStr]);
    const [overdueAmountRes] = await db.getPool().query("SELECT COALESCE(SUM(due_amount), 0) AS count FROM sales WHERE payment_due_date < ? AND payment_status IN ('Pending', 'Unpaid')", [todayStr]);

    // Fetch latest 5 pending logs
    const latestPendingCustomers = await db.query(
      `SELECT s.id, c.name AS customer_name, c.shop_name AS shop_name, p.name AS product_name, s.due_amount, s.payment_due_date 
       FROM sales s 
       JOIN customers c ON s.customer_id = c.id 
       JOIN products p ON s.product_id = p.id 
       WHERE s.payment_status IN ('Pending', 'Unpaid') 
       ORDER BY s.id DESC LIMIT 5`
    );

    // 2. Fetch Recent Activities directly from activity_log
    const logs = await db.query(
      'SELECT description, created_at AS timestamp FROM activity_log ORDER BY id DESC LIMIT 10'
    );
    const recentActivities = logs.map(log => {
      let type = 'system';
      const desc = log.description.toLowerCase();
      if (desc.includes('sale') || desc.includes('sold')) type = 'sale';
      else if (desc.includes('product') || desc.includes('catalog')) type = 'product_add';
      else if (desc.includes('stock') || desc.includes('replenish')) type = 'stock_update';
      else if (desc.includes('customer')) type = 'customer_add';
      else if (desc.includes('payment')) type = 'payment';
      return {
        description: log.description,
        timestamp: log.timestamp,
        type
      };
    });

    res.json({
      success: true,
      kpis: {
        totalProducts: totalProductsRes[0].count,
        totalAvailableStock: totalStockRes[0].count,
        lowStockProducts: lowStockRes[0].count,
        expiring30: expiring30Res[0].count,
        expired: expiredRes[0].count,
        totalCustomers: totalCustomersRes[0].count,
        productsSoldToday: soldTodayRes[0].count,
        expectedSalesThisWeek,
        outstandingAmount: parseFloat(outstandingAmountRes[0].count),
        pendingCustomers: pendingCustomersRes[0].count,
        todayCollections: parseFloat(todayCollectionsRes[0].count),
        todayDue: parseFloat(todayDueRes[0].count),
        overdueAmount: parseFloat(overdueAmountRes[0].count)
      },
      latestPendingCustomers,
      recentActivities
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
