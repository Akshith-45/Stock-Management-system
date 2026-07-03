const express = require('express');
const app = express();

// Load the routes exactly as in server.js
app.use('/api', require('./routes/invoiceRoutes'));

function print (path, layer) {
  if (layer.route) {
    layer.route.stack.forEach(print.bind(null, path + (layer.route.path || '')))
  } else if (layer.name === 'router' && layer.handle.stack) {
    layer.handle.stack.forEach(print.bind(null, path + (layer.regexp.source || '')))
  } else if (layer.method) {
    console.log('%s /api%s', layer.method.toUpperCase(), path)
  }
}

app._router.stack.forEach(print.bind(null, ''))
