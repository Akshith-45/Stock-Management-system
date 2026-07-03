const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');

exports.login = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ success: false, message: 'Please provide email and password.' });
  }

  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  const emailTrimmed = email.trim();
  if (!emailRegex.test(emailTrimmed) || emailTrimmed.includes('..') || emailTrimmed.endsWith('.')) {
    return res.status(400).json({ success: false, message: 'Enter a valid email address.' });
  }

  if (password.length < 8) {
    return res.status(400).json({ success: false, message: 'Password must be at least 8 characters.' });
  }

  try {
    if (!db.getIsConnected()) {
      return res.status(503).json({ 
        success: false, 
        message: 'Database is not connected. Please configure connection in database settings.' 
      });
    }

    const users = await db.query('SELECT * FROM users WHERE email = ?', [email]);
    if (users.length === 0) {
      return res.status(401).json({ success: false, message: 'Invalid credentials.' });
    }

    const user = users[0];
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid credentials.' });
    }

    const token = jwt.sign(
      { id: user.id, name: user.name, email: user.email, role: user.role },
      process.env.JWT_SECRET || 'thirumala_marketers_super_secret_key_12345',
      { expiresIn: '8h' }
    );

    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getCurrentUser = async (req, res) => {
  try {
    if (!db.getIsConnected()) {
      return res.status(530).json({ success: false, message: 'Database disconnected.' });
    }
    const users = await db.query('SELECT id, name, email, role FROM users WHERE id = ?', [req.user.id]);
    if (users.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    res.json({ success: true, user: users[0] });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.setupDb = async (req, res) => {
  const { host, port, username, password, database } = req.body;

  const trimmedHost = host ? host.trim() : '';
  const trimmedPort = port ? String(port).trim() : '';
  const trimmedUser = username ? username.trim() : '';
  const trimmedDb = database ? database.trim() : '';

  if (!trimmedHost || !trimmedPort || !trimmedUser || !trimmedDb) {
    return res.status(400).json({ success: false, message: 'Missing database setup parameters.' });
  }

  const dbNameRegex = /^[a-zA-Z0-9_\-]+$/;
  if (!dbNameRegex.test(trimmedDb)) {
    return res.status(400).json({ success: false, message: 'Database name can only contain letters, numbers, underscores, and hyphens.' });
  }

  if (/[<>]/g.test(trimmedHost) || /[<>]/g.test(trimmedUser)) {
    return res.status(400).json({ success: false, message: 'HTML tags are not allowed.' });
  }

  const portNum = parseInt(trimmedPort, 10);
  if (isNaN(portNum) || portNum < 1 || portNum > 65535) {
    return res.status(400).json({ success: false, message: 'Port number must be a valid integer between 1 and 65535.' });
  }

  try {
    const config = {
      host: trimmedHost,
      port: portNum,
      user: trimmedUser,
      password: password || '',
      database: trimmedDb
    };

    const result = await db.testAndInitConnection(config);
    if (result.success) {
      res.json({ success: true, message: 'Database setup and connected successfully!' });
    } else {
      res.status(400).json({ success: false, message: `Connection failed: ${result.message}` });
    }
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getDbStatus = async (req, res) => {
  res.json({
    success: true,
    isConnected: db.getIsConnected(),
    config: {
      host: db.dbConfig.host,
      port: db.dbConfig.port,
      user: db.dbConfig.user,
      database: db.dbConfig.database
    }
  });
};
