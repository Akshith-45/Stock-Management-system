import React, { useState, useEffect } from 'react';
import axiosInstance from '../utils/axiosInstance';
import { exportToCSV, exportToPDF } from '../utils/exportUtils';
import {
  BarChart3,
  FileText,
  FileSpreadsheet,
  Download,
  Calendar,
  Users,
  Layers,
  ShoppingBag,
  Wallet
} from 'lucide-react';

const Reports = () => {
  const [activeTab, setActiveTab] = useState('inventory'); // inventory, customer, sales_summary, expiry, outstanding
  const [reportData, setReportData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  // Outstanding filters
  const [filterCustomer, setFilterCustomer] = useState('');
  const [filterStatus, setFilterStatus] = useState('All');
  const [filterFrom, setFilterFrom] = useState('');
  const [filterTo, setFilterTo] = useState('');
  const [customers, setCustomers] = useState([]);

  const fetchReportData = async (tab) => {
    try {
      setLoading(true);
      setError('');
      let endpoint = '';
      
      switch (tab) {
        case 'inventory':
          endpoint = '/reports/inventory';
          break;
        case 'customer':
          endpoint = '/reports/customer';
          break;
        case 'sales_summary':
          endpoint = '/reports/sales';
          break;
        case 'expiry':
          endpoint = '/reports/expiry';
          break;
        case 'outstanding':
          endpoint = '/reports/outstanding';
          break;
        default:
          endpoint = '/reports/inventory';
      }
      
      const params = {};
      if (tab === 'outstanding') {
        if (filterCustomer) params.customer_id = filterCustomer;
        if (filterStatus && filterStatus !== 'All') params.status = filterStatus;
        if (filterFrom && filterTo) {
          params.from = filterFrom;
          params.to = filterTo;
        }
      }
      
      const response = await axiosInstance.get(endpoint, { params });
      if (response.data.success) {
        setReportData(response.data.data);
      }
    } catch (err) {
      console.error(err);
      setError('Could not generate report data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReportData(activeTab);
  }, [activeTab, filterCustomer, filterStatus, filterFrom, filterTo]);

  useEffect(() => {
    const fetchCustomers = async () => {
      try {
        const res = await axiosInstance.get('/customers/dropdown');
        if (res.data.success) {
          setCustomers(res.data.customers);
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchCustomers();
  }, []);

  const tabs = [
    { id: 'inventory', name: 'Inventory Report', icon: Layers, desc: 'Detailed breakdown of stock balances, replenishment addition count, and sales deductions.' },
    { id: 'customer', name: 'Customer Report', icon: Users, desc: 'Tracks products purchased and total cumulative quantities bought by individual retail stores.' },
    { id: 'sales_summary', name: 'Sales Summary', icon: ShoppingBag, desc: 'Sales totals grouped by product including overall quantity sold and current leftover stock.' },
    { id: 'expiry', name: 'Expiry Report', icon: Calendar, desc: 'Batches list highlighting expired products and soon-to-expire (within 30 days) inventory stocks.' },
    { id: 'outstanding', name: 'Outstanding Report', icon: Wallet, desc: 'Tracks unpaid invoices, amounts received, remaining dues, status, and payment due dates.' }
  ];

  // Excel CSV Export
  const handleExportCSV = () => {
    if (activeTab === 'inventory') {
      const headers = ['Product ID', 'Product Name', 'Brand', 'Available Stock', 'Stock Added (Total)', 'Stock Sold (Total)'];
      const rows = reportData.map(r => [
        `PROD-${r.id}`, r.name, r.brand, r.available_stock, r.stock_added, r.stock_sold
      ]);
      exportToCSV('Inventory_Report', headers, rows);
    } else if (activeTab === 'customer') {
      const headers = ['Customer Shop Name', 'Owner Name', 'Product Purchased', 'Product Brand', 'Quantity Purchased'];
      const rows = reportData.map(r => [
        r.shop_name, r.customer_name, r.product_name, r.product_brand, r.quantity_purchased
      ]);
      exportToCSV('Customer_Report', headers, rows);
    } else if (activeTab === 'sales_summary') {
      const headers = ['Product ID', 'Product Name', 'Brand', 'Total Quantity Sold', 'Remaining Stock'];
      const rows = reportData.map(r => [
        `PROD-${r.id}`, r.name, r.brand, r.total_quantity_sold, r.remaining_stock
      ]);
      exportToCSV('Sales_Summary_Report', headers, rows);
    } else if (activeTab === 'expiry') {
      const headers = ['Status', 'Product Name', 'Brand', 'Expiry Date', 'Available Stock', 'Days Left / Overdue'];
      
      const expiredRows = (reportData.expired || []).map(r => [
        'EXPIRED', r.name, r.brand, new Date(r.expiry_date).toLocaleDateString(), r.current_stock, `${Math.abs(r.days_to_expiry)} days ago`
      ]);
      const expiringRows = (reportData.expiring30 || []).map(r => [
        'EXPIRING SOON', r.name, r.brand, new Date(r.expiry_date).toLocaleDateString(), r.current_stock, `${r.days_to_expiry} days remaining`
      ]);
      
      exportToCSV('Expiry_Report', headers, [...expiredRows, ...expiringRows]);
    } else if (activeTab === 'outstanding') {
      const headers = ['Invoice ID', 'Sale Date', 'Customer Shop', 'Product Details', 'Total Bill', 'Amount Received', 'Due Amount', 'Due Date', 'Status'];
      const rows = reportData.map(r => [
        `SALE-${r.id}`,
        new Date(r.sale_date).toLocaleDateString('en-IN'),
        r.customer_shop,
        r.product_name,
        r.total_bill,
        r.amount_received,
        r.due_amount,
        r.payment_due_date ? new Date(r.payment_due_date).toLocaleDateString('en-IN') : 'N/A',
        r.payment_status
      ]);
      exportToCSV('Outstanding_Payments_Report', headers, rows);
    }
  };

  // PDF Export
  const handleExportPDF = () => {
    const title = tabs.find(t => t.id === activeTab)?.name || 'Inventory Report';

    if (activeTab === 'inventory') {
      const headers = ['Product ID', 'Product Name', 'Brand', 'Available Stock', 'Total Added', 'Total Sold'];
      const rows = reportData.map(r => [
        `PROD-${r.id}`, r.name, r.brand, r.available_stock, r.stock_added, r.stock_sold
      ]);
      exportToPDF(title, headers, rows);
    } else if (activeTab === 'customer') {
      const headers = ['Customer Shop', 'Owner Name', 'Product Name', 'Brand', 'Quantity Purchased'];
      const rows = reportData.map(r => [
        r.shop_name, r.customer_name, r.product_name, r.product_brand, `${r.quantity_purchased} units`
      ]);
      exportToPDF(title, headers, rows);
    } else if (activeTab === 'sales_summary') {
      const headers = ['Product ID', 'Product Name', 'Brand', 'Total Quantity Sold', 'Leftover Stock'];
      const rows = reportData.map(r => [
        `PROD-${r.id}`, r.name, r.brand, `${r.total_quantity_sold} units`, `${r.remaining_stock} units`
      ]);
      exportToPDF(title, headers, rows);
    } else if (activeTab === 'expiry') {
      const headers = ['Status', 'Product Name', 'Brand', 'Expiry Date', 'Stock Left', 'Pacing Timeline'];
      
      const expiredRows = (reportData.expired || []).map(r => [
        'EXPIRED', r.name, r.brand, new Date(r.expiry_date).toLocaleDateString(), `${r.current_stock} units`, `Expired ${Math.abs(r.days_to_expiry)} days ago`
      ]);
      const expiringRows = (reportData.expiring30 || []).map(r => [
        'EXPIRING SOON', r.name, r.brand, new Date(r.expiry_date).toLocaleDateString(), `${r.current_stock} units`, `${r.days_to_expiry} days left`
      ]);
      
      exportToPDF(title, headers, [...expiredRows, ...expiringRows]);
    } else if (activeTab === 'outstanding') {
      const headers = ['Invoice ID', 'Customer Shop', 'Product Details', 'Total Bill', 'Received', 'Due Amount', 'Due Date', 'Status'];
      const rows = reportData.map(r => [
        `SALE-${r.id}`,
        r.customer_shop,
        r.product_name,
        `₹${parseFloat(r.total_bill).toFixed(2)}`,
        `₹${parseFloat(r.amount_received).toFixed(2)}`,
        `₹${parseFloat(r.due_amount).toFixed(2)}`,
        r.payment_due_date ? new Date(r.payment_due_date).toLocaleDateString('en-IN') : 'N/A',
        r.payment_status
      ]);
      exportToPDF(title, headers, rows);
    }
  };

  return (
    <div className="flex-1 p-6 space-y-6 overflow-y-auto">
      
      {/* Title */}
      <div>
        <h2 className="text-2xl font-bold text-slate-100">Reports Console</h2>
        <p className="text-slate-400 text-xs mt-1">Compile comprehensive distributor reports and export to spreadsheets or print layout sheets.</p>
      </div>

      {/* Tabbed Selectors */}
      <div className="flex border-b border-slate-800 space-x-1 shrink-0 overflow-x-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center space-x-2 px-5 py-3 border-b-2 text-xs font-semibold cursor-pointer transition-all duration-200 shrink-0 ${
                activeTab === tab.id
                  ? 'border-indigo-500 text-indigo-400 bg-indigo-500/5'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="h-4.5 w-4.5" />
              <span>{tab.name}</span>
            </button>
          );
        })}
      </div>

      {/* Reports workspace card */}
      <div className="glass-card rounded-2xl border border-slate-800 p-6 space-y-6">
        
        {/* Desc & Export controls */}
        <div className="flex flex-col md:flex-row md:items-center justify-between pb-5 border-b border-slate-800/80 gap-4">
          <div className="max-w-xl">
            <h3 className="text-md font-bold text-slate-200">
              {tabs.find(t => t.id === activeTab)?.name}
            </h3>
            <p className="text-slate-400 text-xs mt-1">
              {tabs.find(t => t.id === activeTab)?.desc}
            </p>
          </div>

          <div className="flex items-center space-x-3 shrink-0">
            <button
              onClick={handleExportCSV}
              disabled={loading || reportData.length === 0}
              className="px-4 py-2.5 bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-300 text-xs font-semibold rounded-xl flex items-center space-x-2 cursor-pointer disabled:opacity-50 transition-colors"
            >
              <FileSpreadsheet className="h-4.5 w-4.5 text-emerald-400" />
              <span>Export Excel (CSV)</span>
            </button>

            <button
              onClick={handleExportPDF}
              disabled={loading || reportData.length === 0}
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl flex items-center space-x-2 shadow-lg shadow-indigo-600/20 cursor-pointer disabled:opacity-50 transition-colors"
            >
              <FileText className="h-4.5 w-4.5" />
              <span>Export PDF / Print</span>
            </button>
          </div>
        </div>

        {/* Outstanding Report Filters */}
        {activeTab === 'outstanding' && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 p-4 rounded-xl bg-slate-950/40 border border-slate-800 text-xs">
            <div className="space-y-1">
              <label className="text-slate-400 font-semibold block">Customer Filter</label>
              <select
                value={filterCustomer}
                onChange={(e) => setFilterCustomer(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option value="">All Customers</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.shop_name} ({c.name})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-slate-400 font-semibold block">Status Filter</label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option value="All">All Invoices</option>
                <option value="Pending">Pending</option>
                <option value="Unpaid">Unpaid</option>
                <option value="Overdue">Overdue</option>
                <option value="Paid">Paid</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-slate-400 font-semibold block">From Date</label>
              <input
                type="date"
                value={filterFrom}
                onChange={(e) => setFilterFrom(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-slate-400 font-semibold block">To Date</label>
              <input
                type="date"
                value={filterTo}
                onChange={(e) => setFilterTo(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>
        )}

        {/* Data List Preview grid */}
        <div className="border border-slate-900 rounded-xl overflow-hidden bg-slate-950/20">
          {loading ? (
            <div className="p-12 text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-indigo-500 mx-auto"></div>
              <p className="text-slate-500 text-xs mt-3">Compiling records...</p>
            </div>
          ) : error ? (
            <div className="p-12 text-center text-red-400 text-xs">
              {error}
            </div>
          ) : activeTab === 'inventory' ? (
            // INVENTORY PREVIEW
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-900/50 border-b border-slate-800 text-slate-500 text-[10px] font-bold uppercase tracking-wider">
                  <th className="py-3.5 px-6">Product Details</th>
                  <th className="py-3.5 px-4">Brand</th>
                  <th className="py-3.5 px-4 text-center">Available Stock</th>
                  <th className="py-3.5 px-4 text-center font-semibold text-emerald-500">Stock Added</th>
                  <th className="py-3.5 px-4 text-center font-semibold text-indigo-500">Stock Sold</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50 text-xs text-slate-300">
                {reportData.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-900/10">
                    <td className="py-3 px-6 font-semibold text-slate-200">{row.name}</td>
                    <td className="py-3 px-4">{row.brand}</td>
                    <td className="py-3 px-4 text-center font-semibold">{row.available_stock}</td>
                    <td className="py-3 px-4 text-center text-emerald-400">+{row.stock_added}</td>
                    <td className="py-3 px-4 text-center text-indigo-400">-{row.stock_sold}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : activeTab === 'customer' ? (
            // CUSTOMER PREVIEW
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-900/50 border-b border-slate-800 text-slate-500 text-[10px] font-bold uppercase tracking-wider">
                  <th className="py-3.5 px-6">Customer Shop</th>
                  <th className="py-3.5 px-4">Owner Name</th>
                  <th className="py-3.5 px-4">Product Purchased</th>
                  <th className="py-3.5 px-4">Brand</th>
                  <th className="py-3.5 px-4 text-center">Quantity Purchased</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50 text-xs text-slate-300">
                {reportData.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-900/10">
                    <td className="py-3 px-6 font-semibold text-slate-200">{row.shop_name}</td>
                    <td className="py-3 px-4">{row.customer_name}</td>
                    <td className="py-3 px-4">{row.product_name}</td>
                    <td className="py-3 px-4">{row.product_brand}</td>
                    <td className="py-3 px-4 text-center font-bold">{row.quantity_purchased} units</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : activeTab === 'sales_summary' ? (
            // SALES SUMMARY PREVIEW
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-900/50 border-b border-slate-800 text-slate-500 text-[10px] font-bold uppercase tracking-wider">
                  <th className="py-3.5 px-6">Product Details</th>
                  <th className="py-3.5 px-4">Brand</th>
                  <th className="py-3.5 px-4 text-center">Total Quantity Sold</th>
                  <th className="py-3.5 px-4 text-center">Remaining Stock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50 text-xs text-slate-300">
                {reportData.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-900/10">
                    <td className="py-3 px-6 font-semibold text-slate-200">{row.name}</td>
                    <td className="py-3 px-4">{row.brand}</td>
                    <td className="py-3 px-4 text-center font-bold text-indigo-400">{row.total_quantity_sold} units</td>
                    <td className="py-3 px-4 text-center">{row.remaining_stock} units</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : activeTab === 'expiry' ? (
            // EXPIRY PREVIEW
            <div className="divide-y divide-slate-850">
              {/* Expired Section preview */}
              <div className="p-4 space-y-3">
                <span className="text-[10px] text-red-400 font-bold uppercase tracking-wider block">Expired Products (Red Highlight)</span>
                {(!reportData.expired || reportData.expired.length === 0) ? (
                  <p className="text-slate-500 text-[11px] italic pl-2">No expired products detected.</p>
                ) : (
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-900 border-b border-slate-800 text-slate-500 text-[9px] font-semibold uppercase tracking-wider">
                        <th className="py-2 px-4">Product Name</th>
                        <th className="py-2 px-4">Brand</th>
                        <th className="py-2 px-4">Expiry Date</th>
                        <th className="py-2 px-4 text-center">Available Stock</th>
                        <th className="py-2 px-4 text-right">Expired Pacing</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-900/50 text-[11px] text-slate-300">
                      {reportData.expired.map((r) => (
                        <tr key={r.id} className="hover:bg-slate-900/10">
                          <td className="py-2 px-4 text-red-400 font-semibold">{r.name}</td>
                          <td className="py-2 px-4">{r.brand}</td>
                          <td className="py-2 px-4">{new Date(r.expiry_date).toLocaleDateString()}</td>
                          <td className="py-2 px-4 text-center">{r.current_stock}</td>
                          <td className="py-2 px-4 text-right text-red-400">{Math.abs(r.days_to_expiry)} days ago</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              {/* Expiring Soon preview */}
              <div className="p-4 space-y-3">
                <span className="text-[10px] text-amber-400 font-bold uppercase tracking-wider block">Expiring Within 30 Days (Orange Highlight)</span>
                {(!reportData.expiring30 || reportData.expiring30.length === 0) ? (
                  <p className="text-slate-500 text-[11px] italic pl-2">No products expiring within 30 days.</p>
                ) : (
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-900 border-b border-slate-800 text-slate-500 text-[9px] font-semibold uppercase tracking-wider">
                        <th className="py-2 px-4">Product Name</th>
                        <th className="py-2 px-4">Brand</th>
                        <th className="py-2 px-4">Expiry Date</th>
                        <th className="py-2 px-4 text-center">Available Stock</th>
                        <th className="py-2 px-4 text-right">Days Remaining</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-900/50 text-[11px] text-slate-300">
                      {reportData.expiring30.map((r) => (
                        <tr key={r.id} className="hover:bg-slate-900/10">
                          <td className="py-2 px-4 text-amber-400 font-semibold">{r.name}</td>
                          <td className="py-2 px-4">{r.brand}</td>
                          <td className="py-2 px-4">{new Date(r.expiry_date).toLocaleDateString()}</td>
                          <td className="py-2 px-4 text-center">{r.current_stock}</td>
                          <td className="py-2 px-4 text-right text-amber-400">{r.days_to_expiry} days</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          ) : activeTab === 'outstanding' ? (
            // OUTSTANDING PREVIEW
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-900/50 border-b border-slate-800 text-slate-500 text-[10px] font-bold uppercase tracking-wider">
                  <th className="py-3.5 px-6">Invoice Details</th>
                  <th className="py-3.5 px-4">Customer Shop</th>
                  <th className="py-3.5 px-4">Product Details</th>
                  <th className="py-3.5 px-4 text-center">Due Date</th>
                  <th className="py-3.5 px-4 text-right">Total Bill</th>
                  <th className="py-3.5 px-4 text-right">Received</th>
                  <th className="py-3.5 px-4 text-right">Due Amount</th>
                  <th className="py-3.5 px-6 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50 text-xs text-slate-300">
                {reportData.map((row) => {
                  const isOverdue = row.payment_due_date && new Date(row.payment_due_date) < new Date() && row.payment_status !== 'Paid';
                  return (
                    <tr key={row.id} className="hover:bg-slate-900/10">
                      <td className="py-3 px-6">
                        <span className="font-semibold text-slate-200 block">SALE-{row.id}</span>
                        <span className="text-[10px] text-slate-500">{new Date(row.sale_date).toLocaleDateString('en-IN')}</span>
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-200">{row.customer_shop}</td>
                      <td className="py-3 px-4">{row.product_name}</td>
                      <td className="py-3 px-4 text-center">
                        {row.payment_due_date ? (
                          <span className={isOverdue ? 'text-red-450 font-semibold' : ''}>
                            {new Date(row.payment_due_date).toLocaleDateString('en-IN')}
                          </span>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold">
                        ₹{parseFloat(row.total_bill).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3 px-4 text-right text-emerald-400">
                        ₹{parseFloat(row.amount_received).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3 px-4 text-right font-bold">
                        <span className={parseFloat(row.due_amount) > 0 ? 'text-rose-400' : 'text-emerald-400'}>
                          ₹{parseFloat(row.due_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </span>
                      </td>
                      <td className="py-3 px-6 text-center">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold tracking-wide uppercase ${
                          row.payment_status === 'Paid'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/15'
                            : isOverdue
                            ? 'bg-red-500/10 text-red-400 border border-red-500/15'
                            : 'bg-rose-500/10 text-rose-400 border border-rose-500/15'
                        }`}>
                          {row.payment_status === 'Paid' ? 'Paid' : isOverdue ? 'Overdue' : 'Pending'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : null}
        </div>

      </div>
    </div>
  );
};

export default Reports;
