const bcrypt = require('bcryptjs');
const db = require('../config/db');

const escapeHtml = (str) => {
  if (typeof str !== 'string') return str;
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
};

exports.getSettings = async (req, res) => {
  try {
    const settings = await db.query('SELECT * FROM settings');
    const settingsMap = {};
    settings.forEach(s => {
      settingsMap[s.key_name] = s.key_value;
    });

    res.json({
      success: true,
      settings: {
        business_name: settingsMap['business_name'] || 'Thirumala Marketers',
        db_connected: db.getIsConnected()
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateBusinessName = async (req, res) => {
  const { business_name } = req.body;
  if (!business_name || !business_name.trim()) {
    return res.status(400).json({ success: false, message: 'Business name is required.' });
  }

  const trimmed = business_name.trim();
  const nameRegex = /^[a-zA-Z0-9\s&\-\.]+$/;

  if (trimmed.length < 3) {
    return res.status(400).json({ success: false, message: 'Business name must be at least 3 characters.' });
  }
  if (trimmed.length > 100) {
    return res.status(400).json({ success: false, message: 'Business name cannot exceed 100 characters.' });
  }
  if (!nameRegex.test(trimmed)) {
    return res.status(400).json({ success: false, message: 'Business name can only contain letters, numbers, spaces, &, -, and .' });
  }
  if (/[<>]/g.test(trimmed)) {
    return res.status(400).json({ success: false, message: 'Business name cannot contain HTML tags.' });
  }

  try {
    const escaped = escapeHtml(trimmed);
    const existing = await db.query('SELECT * FROM settings WHERE key_name = ?', ['business_name']);
    if (existing.length > 0) {
      await db.query('UPDATE settings SET key_value = ? WHERE key_name = ?', [escaped, 'business_name']);
    } else {
      await db.query('INSERT INTO settings (key_name, key_value) VALUES (?, ?)', ['business_name', escaped]);
    }
    res.json({ success: true, message: 'Business name updated successfully.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const userId = req.user.id;

  if (!currentPassword || !newPassword) {
    return res.status(400).json({ success: false, message: 'Please provide current and new password.' });
  }

  const strongPasswordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{8,}$/;
  if (!strongPasswordRegex.test(newPassword)) {
    return res.status(400).json({ 
      success: false, 
      message: 'New password must be at least 8 characters long and contain at least one uppercase letter, one lowercase letter, one number, and one special character.' 
    });
  }

  try {
    const users = await db.query('SELECT password FROM users WHERE id = ?', [userId]);
    if (users.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const user = users[0];
    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Incorrect current password.' });
    }

    const hashedNewPassword = await bcrypt.hash(newPassword, 10);
    await db.query('UPDATE users SET password = ? WHERE id = ?', [hashedNewPassword, userId]);

    res.json({ success: true, message: 'Password updated successfully.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.backupDatabase = async (req, res) => {
  try {
    if (!db.getIsConnected()) {
      return res.status(400).json({ success: false, message: 'Database is not connected.' });
    }

    const pool = db.getPool();
    // Get all tables
    const dbName = db.dbConfig.database;
    const [tables] = await pool.query('SHOW TABLES');
    const tableKey = `Tables_in_${dbName.toLowerCase()}`;
    const tableKeyNormal = `Tables_in_${dbName}`;
    
    let sqlDump = `-- Thirumala Marketers Database Backup\n`;
    sqlDump += `-- Date: ${new Date().toISOString()}\n\n`;
    sqlDump += `SET FOREIGN_KEY_CHECKS = 0;\n\n`;

    for (const tableRow of tables) {
      // Handle case variation in table lists keys
      const tableName = tableRow[tableKey] || tableRow[tableKeyNormal] || Object.values(tableRow)[0];
      
      sqlDump += `-- ------------------------------------------------------\n`;
      sqlDump += `-- Table structure for table \`${tableName}\`\n`;
      sqlDump += `-- ------------------------------------------------------\n`;
      sqlDump += `DROP TABLE IF EXISTS \`${tableName}\`;\n`;
      
      // Get Create Statement
      const [createResult] = await pool.query(`SHOW CREATE TABLE \`${tableName}\``);
      const createTableSql = createResult[0]['Create Table'];
      sqlDump += `${createTableSql};\n\n`;

      // Get Table Data
      sqlDump += `-- Dumping data for table \`${tableName}\`\n`;
      const [rows] = await pool.query(`SELECT * FROM \`${tableName}\``);
      
      if (rows.length > 0) {
        const columns = Object.keys(rows[0]).map(col => `\`${col}\``).join(', ');
        sqlDump += `INSERT INTO \`${tableName}\` (${columns}) VALUES\n`;
        
        const valueStrings = rows.map(row => {
          const vals = Object.values(row).map(val => {
            if (val === null) return 'NULL';
            if (val instanceof Date) return `'${val.toISOString().slice(0, 19).replace('T', ' ')}'`;
            if (typeof val === 'string') return `'${val.replace(/'/g, "''")}'`;
            if (typeof val === 'boolean') return val ? 1 : 0;
            return val;
          }).join(', ');
          return `(${vals})`;
        });

        sqlDump += valueStrings.join(',\n') + ';\n';
      }
      sqlDump += `\n`;
    }

    sqlDump += `SET FOREIGN_KEY_CHECKS = 1;\n`;

    res.setHeader('Content-Type', 'application/sql');
    res.setHeader('Content-Disposition', `attachment; filename=thirumala_backup_${new Date().toISOString().split('T')[0]}.sql`);
    res.status(200).send(sqlDump);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
