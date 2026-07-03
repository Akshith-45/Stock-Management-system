(async () => {
  try {
    const loginRes = await fetch('http://localhost:5000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin@thirumala.com',
        password: 'adminpassword'
      })
    });
    const loginData = await loginRes.json();
    const token = loginData.token;
    console.log('Login successful, token obtained.');

    const res = await fetch('http://localhost:5000/api/invoices/3', {
      headers: { Authorization: `Bearer ${token}` }
    });
    console.log('GET /api/invoices/3 STATUS:', res.status);
    const text = await res.text();
    console.log('GET /api/invoices/3 TEXT:', text);
  } catch (err) {
    console.error('Error fetching:', err);
  }
})();
