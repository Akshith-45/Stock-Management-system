/**
 * Helper to export data arrays to CSV format and trigger download
 */
export const exportToCSV = (filename, headers, rows) => {
  // Build CSV content
  const csvRows = [];
  
  // Add headers
  csvRows.push(headers.map(h => `"${h.replace(/"/g, '""')}"`).join(','));
  
  // Add data rows
  rows.forEach(row => {
    const values = row.map(val => {
      if (val === null || val === undefined) return '""';
      const str = String(val);
      return `"${str.replace(/"/g, '""')}"`;
    });
    csvRows.push(values.join(','));
  });
  
  const csvContent = csvRows.join('\n');
  
  // Add UTF-8 BOM for Microsoft Excel compatibility
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}_${new Date().toISOString().split('T')[0]}.csv`);
  link.style.visibility = 'hidden';
  
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

/**
 * Helper to generate a clean, print-friendly window layout and trigger print/PDF dialog
 */
export const exportToPDF = (title, headers, rows, businessName = 'Thirumala Marketers') => {
  const printWindow = window.open('', '_blank');
  
  const htmlContent = `
    <html>
      <head>
        <title>${title} - ${businessName}</title>
        <style>
          body {
            font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
            color: #333;
            padding: 40px;
            font-size: 12px;
          }
          .header {
            margin-bottom: 30px;
            border-bottom: 2px solid #4f46e5;
            padding-bottom: 15px;
          }
          .business-title {
            font-size: 24px;
            font-weight: bold;
            color: #4f46e5;
            margin: 0 0 5px 0;
          }
          .report-title {
            font-size: 16px;
            color: #475569;
            margin: 0;
            text-transform: uppercase;
            letter-spacing: 0.5px;
          }
          .meta-info {
            float: right;
            text-align: right;
            font-size: 11px;
            color: #64748b;
          }
          .clear {
            clear: both;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 20px;
          }
          th {
            background-color: #f1f5f9;
            color: #1e293b;
            font-weight: bold;
            text-align: left;
            padding: 10px 8px;
            border-bottom: 2px solid #cbd5e1;
            text-transform: uppercase;
            font-size: 10px;
          }
          td {
            padding: 10px 8px;
            border-bottom: 1px solid #e2e8f0;
            color: #334155;
          }
          tr:nth-child(even) td {
            background-color: #f8fafc;
          }
          .footer {
            margin-top: 50px;
            border-top: 1px solid #e2e8f0;
            padding-top: 15px;
            font-size: 10px;
            color: #94a3b8;
            text-align: center;
          }
          @media print {
            body { padding: 0; }
            button { display: none; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="meta-info">
            Generated Date: ${new Date().toLocaleDateString()}<br>
            Time: ${new Date().toLocaleTimeString()}
          </div>
          <h1 class="business-title">${businessName}</h1>
          <h2 class="report-title">${title}</h2>
          <div class="clear"></div>
        </div>
        
        <table>
          <thead>
            <tr>
              ${headers.map(h => `<th>${h}</th>`).join('')}
            </tr>
          </thead>
          <tbody>
            ${rows.map(row => `
              <tr>
                ${row.map(val => `<td>${val === null || val === undefined ? '' : val}</td>`).join('')}
              </tr>
            `).join('')}
          </tbody>
        </table>
        
        <div class="footer">
          Thirumala Marketers Inventory System. All rights reserved. Page 1 of 1
        </div>
        
        <script>
          window.onload = function() {
            setTimeout(function() {
              window.print();
              // window.close(); // Optional: close print window after print dialog is closed
            }, 500);
          }
        </script>
      </body>
    </html>
  `;
  
  printWindow.document.open();
  printWindow.document.write(htmlContent);
  printWindow.document.close();
};
