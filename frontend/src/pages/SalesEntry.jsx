import React, { useState, useEffect } from 'react';
import axiosInstance from '../utils/axiosInstance';
import ConfirmDialog from '../components/ConfirmDialog';
import VerificationModal from '../components/VerificationModal';
import AutocompleteDropdown from '../components/AutocompleteDropdown';
import InvoicePreviewModal from '../components/InvoicePreviewModal';
import {
  ShoppingBag,
  Plus,
  AlertCircle,
  TrendingUp,
  User,
  Calendar,
  Layers,
  Trash2,
  CalendarDays,
  X,
  FileText,
  Eye,
  Download,
  MessageSquare
} from 'lucide-react';

const SalesEntry = () => {
  const [sales, setSales] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Range Delete State
  const [rangeFrom, setRangeFrom] = useState('');
  const [rangeTo, setRangeTo] = useState('');

  // Confirmation Modals State
  const [isConfirmDeleteOpen, setIsConfirmDeleteOpen] = useState(false);
  const [saleToDelete, setSaleToDelete] = useState(null);
  const [isConfirmRangeDeleteOpen, setIsConfirmRangeDeleteOpen] = useState(false);
  const [isVerifyOpen, setIsVerifyOpen] = useState(false);
  const [verifyCallback, setVerifyCallback] = useState(null);
  const [verifyMessage, setVerifyMessage] = useState('');

  // Toast state
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  // Modal & Form States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedSaleIdForInvoice, setSelectedSaleIdForInvoice] = useState(null);
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const defaultForm = {
    customer_id: '',
    product_id: '',
    quantity_sold: '',
    sale_date: new Date().toISOString().split('T')[0],
    remarks: '',
    amount_received: '0',
    payment_due_date: ''
  };
  const [formData, setFormData] = useState(defaultForm);
  const [selectedProductDetails, setSelectedProductDetails] = useState(null);
  const [formError, setFormError] = useState('');
  const [formLoading, setFormLoading] = useState(false);

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 4000);
  };

  const fetchSalesData = async () => {
    try {
      setLoading(true);
      const salesRes = await axiosInstance.get('/sales');
      if (salesRes.data.success) {
        setSales(salesRes.data.sales);
      }

      const customersRes = await axiosInstance.get('/customers/dropdown');
      if (customersRes.data.success) {
        setCustomers(customersRes.data.customers);
      }

      const productsRes = await axiosInstance.get('/products/dropdown');
      if (productsRes.data.success) {
        setProducts(productsRes.data.products);
      }
    } catch (err) {
      console.error(err);
      setError('Could not load sales records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSalesData();
  }, []);

  const handleProductChange = (productId, selectedProductObj) => {
    setFormData(prev => ({
      ...prev,
      product_id: productId,
      amount_received: '0'
    }));
    setSelectedProductDetails(selectedProductObj || null);
  };

  const handleCustomerChange = (customerId) => {
    setFormData(prev => ({
      ...prev,
      customer_id: customerId
    }));
  };

  const handleInputChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const selectedProduct = products.find(p => String(p.id) === String(formData.product_id));
  const sellingPrice = selectedProduct ? parseFloat(selectedProduct.selling_price) : 0;
  const purchasePrice = selectedProduct ? parseFloat(selectedProduct.purchase_price) : 0;
  const quantity = parseInt(formData.quantity_sold) || 0;
  const totalBill = quantity * sellingPrice;
  const purchaseTotal = quantity * purchasePrice;
  const amtReceived = parseFloat(formData.amount_received) || 0;
  const dueAmount = Math.max(0, totalBill - amtReceived);

  const validateSaleForm = () => {
    const errors = {};
    if (!formData.customer_id) {
      errors.customer_id = 'Please select a customer.';
    }
    if (!formData.product_id) {
      errors.product_id = 'Please select a product.';
    }
    
    if (formData.quantity_sold === undefined || formData.quantity_sold === null || String(formData.quantity_sold).trim() === '') {
      errors.quantity_sold = 'Quantity sold is required.';
    } else {
      const qty = Number(formData.quantity_sold);
      if (!Number.isInteger(qty)) {
        errors.quantity_sold = 'Quantity sold must be a whole number.';
      } else if (qty <= 0) {
        errors.quantity_sold = 'Quantity sold must be greater than zero.';
      } else if (selectedProductDetails && selectedProductDetails.current_stock < qty) {
        errors.quantity_sold = `Insufficient stock. Only ${selectedProductDetails.current_stock} units available.`;
      }
    }

    if (formData.amount_received === undefined || formData.amount_received === null || String(formData.amount_received).trim() === '') {
      errors.amount_received = 'Amount received is required.';
    } else {
      const amtRec = parseFloat(formData.amount_received);
      if (isNaN(amtRec) || amtRec < 0) {
        errors.amount_received = 'Amount received cannot be negative.';
      } else if (amtRec > totalBill + 0.01) {
        errors.amount_received = 'Amount received cannot exceed total bill amount.';
      }
    }

    if (dueAmount > 0.01) {
      if (!formData.payment_due_date) {
        errors.payment_due_date = 'Please select a payment due date for the outstanding balance.';
      } else {
        const d = new Date(formData.payment_due_date);
        if (isNaN(d.getTime())) {
          errors.payment_due_date = 'Enter a valid payment due date.';
        }
      }
    }

    if (formData.remarks) {
      const remarksTrimmed = formData.remarks.trim();
      if (remarksTrimmed.length > 500) {
        errors.remarks = 'Remarks cannot exceed 500 characters.';
      } else if (/[<>]/g.test(remarksTrimmed)) {
        errors.remarks = 'Remarks cannot contain HTML tags.';
      } else if (/javascript:/i.test(remarksTrimmed) || /<script/i.test(remarksTrimmed)) {
        errors.remarks = 'Remarks cannot contain scripts.';
      }
    }

    setFieldErrors(errors);

    const errorKeys = Object.keys(errors);
    if (errorKeys.length > 0) {
      const firstKey = errorKeys[0];
      const inputEl = document.querySelector(`[name="${firstKey}"]`);
      if (inputEl) {
        inputEl.focus();
        inputEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return false;
    }
    return true;
  };

  const handleSubmitSale = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!validateSaleForm()) return;
    setFormLoading(true);

    try {
      const response = await axiosInstance.post('/sales', formData);
      if (response.data.success) {
        setIsModalOpen(false);
        setFormData(defaultForm);
        setSelectedProductDetails(null);
        fetchSalesData();
        showToast('Sales transaction recorded successfully.');
        window.dispatchEvent(new CustomEvent('refresh-notifications'));
      }
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to record sales transaction.');
    } finally {
      setFormLoading(false);
    }
  };

  const triggerDeleteSale = (sale) => {
    setSaleToDelete(sale);
    setIsConfirmDeleteOpen(true);
  };

  const handleDeleteIndividualWithPassword = async (password) => {
    if (!saleToDelete) return;
    const response = await axiosInstance.delete(`/sales/${saleToDelete.id}`, {
      headers: { 'x-admin-password': password }
    });
    if (response.data.success) {
      showToast('Sales record deleted and stock restored successfully.');
      fetchSalesData();
      window.dispatchEvent(new CustomEvent('refresh-notifications'));
      setSaleToDelete(null);
    }
  };

  const triggerRangeDelete = () => {
    if (!rangeFrom || !rangeTo) {
      showToast('Please select both From and To dates.', 'danger');
      return;
    }
    setIsConfirmRangeDeleteOpen(true);
  };

  const handleDeleteRangeWithPassword = async (password) => {
    const response = await axiosInstance.delete(`/sales/range?from=${rangeFrom}&to=${rangeTo}`, {
      headers: { 'x-admin-password': password }
    });
    if (response.data.success) {
      showToast('Sales records deleted successfully.');
      setRangeFrom('');
      setRangeTo('');
      fetchSalesData();
      window.dispatchEvent(new CustomEvent('refresh-notifications'));
    }
  };

  return (
    <div className="flex-1 p-6 space-y-6 overflow-y-auto relative">
      {/* Toast Alert overlay */}
      {toast.show && (
        <div className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-2xl border flex items-center space-x-2.5 animate-in slide-in-from-bottom-5 duration-300 ${
          toast.type === 'success' 
            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' 
            : 'bg-red-500/10 text-red-400 border-red-500/20'
        }`}>
          <span>{toast.message}</span>
        </div>
      )}

      {/* Header controls */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-100">Sales Transactions</h2>
          <p className="text-slate-400 text-xs mt-1">Manually log product distributions and view sales metrics.</p>
        </div>
        <button
          onClick={() => {
            setFormData(defaultForm);
            setSelectedProductDetails(null);
            setFormError('');
            setFieldErrors({});
            setIsModalOpen(true);
          }}
          className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold px-4 py-3 rounded-xl flex items-center space-x-2 shadow-lg shadow-indigo-600/25 cursor-pointer self-start md:self-auto"
        >
          <Plus className="h-4.5 w-4.5" />
          <span>Record New Sale</span>
        </button>
      </div>

      {/* Analytics bar */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="glass-card rounded-2xl border border-slate-800 p-5 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-slate-500 font-semibold block uppercase">Total Sales Transactions</span>
            <span className="text-xl font-bold text-slate-200 mt-0.5 block">{sales.length} logs</span>
          </div>
          <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl text-indigo-400">
            <ShoppingBag className="h-5 w-5" />
          </div>
        </div>

        <div className="glass-card rounded-2xl border border-slate-800 p-5 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-slate-500 font-semibold block uppercase">Total Quantities Sold</span>
            <span className="text-xl font-bold text-indigo-400 mt-0.5 block">
              {sales.reduce((acc, curr) => acc + curr.quantity_sold, 0)} units
            </span>
          </div>
          <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl text-indigo-400">
            <TrendingUp className="h-5 w-5" />
          </div>
        </div>

        <div className="glass-card rounded-2xl border border-slate-800 p-5 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-slate-500 font-semibold block uppercase">Retail Shops Served</span>
            <span className="text-xl font-bold text-slate-200 mt-0.5 block">{customers.length} shops</span>
          </div>
          <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl text-indigo-400">
            <User className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* Date Range Delete Control Bar */}
      <div className="glass-card rounded-2xl border border-slate-800 p-4 flex flex-wrap items-center gap-4 bg-slate-900/10">
        <div className="flex items-center space-x-2 text-xs font-semibold text-slate-400 shrink-0">
          <CalendarDays className="h-4.5 w-4.5 text-indigo-400" />
          <span>Delete Sales In Period:</span>
        </div>

        <div className="flex items-center space-x-2 text-xs">
          <label className="text-slate-500">From:</label>
          <input
            type="date"
            value={rangeFrom}
            onChange={(e) => setRangeFrom(e.target.value)}
            className="bg-slate-900 border border-slate-800 text-slate-300 text-xs rounded-xl px-3 py-1.5 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex items-center space-x-2 text-xs">
          <label className="text-slate-500">To:</label>
          <input
            type="date"
            value={rangeTo}
            onChange={(e) => setRangeTo(e.target.value)}
            className="bg-slate-900 border border-slate-800 text-slate-300 text-xs rounded-xl px-3 py-1.5 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <button
          onClick={triggerRangeDelete}
          className="bg-red-500/15 border border-red-500/20 text-red-400 text-xs font-semibold px-4 py-2 rounded-xl hover:bg-red-500 hover:text-white transition-all cursor-pointer"
        >
          Delete Sales Between Dates
        </button>
      </div>

      {/* Sales Transactions log */}
      <div className="glass-card rounded-2xl border border-slate-800 overflow-hidden">
        {loading ? (
          <div className="p-12 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-indigo-500 mx-auto"></div>
            <p className="text-slate-500 text-xs mt-3">Loading sales records...</p>
          </div>
        ) : sales.length === 0 ? (
          <div className="p-12 text-center">
            <ShoppingBag className="h-12 w-12 text-slate-700 mx-auto mb-4 opacity-50" />
            <h4 className="text-slate-300 text-sm font-semibold">No Sales Logged</h4>
            <p className="text-slate-500 text-xs mt-1">Manually record a sales transaction to update inventory levels.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-900/50 border-b border-slate-800 text-slate-400 text-[10px] font-bold uppercase tracking-wider">
                  <th className="py-4 px-6">Date</th>
                  <th className="py-4 px-4">Invoice No</th>
                  <th className="py-4 px-4">Customer Shop</th>
                  <th className="py-4 px-4">GST Number</th>
                  <th className="py-4 px-4">Product Details</th>
                  <th className="py-4 px-4 text-center">Quantity</th>
                  <th className="py-4 px-4 text-right">Billing (Total / Rec. / Due)</th>
                  <th className="py-4 px-4 text-center">Status</th>
                  <th className="py-4 px-4">Remarks / Notes</th>
                  <th className="py-4 px-6 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {sales.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-900/20 transition-colors">
                    <td className="py-4 px-6 text-xs text-slate-300">
                      <span className="flex items-center space-x-1.5">
                        <Calendar className="h-4 w-4 text-slate-500 shrink-0" />
                        <span>{new Date(item.sale_date).toLocaleDateString()}</span>
                      </span>
                    </td>
                    <td className="py-4 px-4 font-semibold text-xs text-indigo-400 font-mono">
                      {item.invoice_number || 'N/A'}
                    </td>
                    <td className="py-4 px-4">
                      <span className="font-semibold text-sm text-slate-200 block">{item.customer_shop}</span>
                      <span className="text-[10px] text-slate-500">Contact: {item.customer_name}</span>
                    </td>
                    <td className="py-4 px-4 font-mono text-xs text-slate-400">
                      {item.customer_gst && item.customer_gst !== 'Not Provided' ? item.customer_gst : 'N/A'}
                    </td>
                    <td className="py-4 px-4">
                      <span className="text-xs font-semibold text-slate-300 block">{item.product_name}</span>
                      <span className="text-[10px] text-slate-500">{item.product_brand}</span>
                    </td>
                    <td className="py-4 px-4 text-center font-semibold text-slate-300 text-xs">
                      {item.quantity_sold} units
                    </td>
                    <td className="py-4 px-4 text-right text-xs">
                      <div className="font-semibold text-slate-200">Total: ₹{parseFloat(item.total_bill || 0).toFixed(2)}</div>
                      <div className="text-[10px] text-emerald-400">Rec.: ₹{parseFloat(item.amount_received || 0).toFixed(2)}</div>
                      {parseFloat(item.due_amount || 0) > 0 && (
                        <div className="text-[10px] text-amber-400 font-medium">Due: ₹{parseFloat(item.due_amount).toFixed(2)}</div>
                      )}
                    </td>
                    <td className="py-4 px-4 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                        item.payment_status === 'Paid' 
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                          : item.payment_status === 'Pending' 
                          ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' 
                          : 'bg-red-500/10 text-red-400 border border-red-500/20'
                      }`}>
                        {item.payment_status || 'Paid'}
                      </span>
                      {item.payment_due_date && item.payment_status !== 'Paid' && (
                        <span className="text-[8px] text-slate-500 block mt-1">Due: {new Date(item.payment_due_date).toLocaleDateString()}</span>
                      )}
                    </td>
                    <td className="py-4 px-4 text-xs text-slate-400 italic max-w-xs truncate" title={item.remarks}>
                      {item.remarks || '-'}
                    </td>
                    <td className="py-4 px-6 text-center">
                      <div className="flex items-center justify-center space-x-2">
                        {item.invoice_id ? (
                          <>
                            <button
                              onClick={() => {
                                setSelectedSaleIdForInvoice(item.id);
                                setIsInvoiceModalOpen(true);
                              }}
                              className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-indigo-400 hover:border-indigo-500/30 transition-all cursor-pointer"
                              title="View Invoice"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            <button
                              onClick={async () => {
                                try {
                                  const token = localStorage.getItem('token');
                                  const response = await fetch(`http://localhost:5000/api/invoices/download/${item.invoice_id}`, {
                                    headers: {
                                      'Authorization': token ? `Bearer ${token}` : ''
                                    }
                                  });
                                  if (!response.ok) {
                                    throw new Error('Failed to download invoice PDF.');
                                  }
                                  const blob = await response.blob();
                                  const url = window.URL.createObjectURL(blob);
                                  const a = document.createElement('a');
                                  a.href = url;
                                  a.download = `Invoice-${item.invoice_number || 'TM'}.pdf`;
                                  document.body.appendChild(a);
                                  a.click();
                                  document.body.removeChild(a);
                                  window.URL.revokeObjectURL(url);
                                } catch (error) {
                                  console.error(error);
                                  alert('Error downloading PDF: ' + error.message);
                                }
                              }}
                              className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-indigo-400 hover:border-indigo-500/30 transition-all cursor-pointer"
                              title="Download PDF"
                            >
                              <Download className="h-4 w-4" />
                            </button>
                            <button
                              onClick={async () => {
                                try {
                                  const res = await axiosInstance.post('/invoices/send-whatsapp', {
                                    invoice_id: item.invoice_id,
                                    client_url: window.location.origin
                                  });
                                  if (res.data.success) {
                                    window.open(res.data.whatsappUrl, '_blank');
                                  }
                                } catch (err) {
                                  console.error(err);
                                  showToast('Failed to build WhatsApp message.', 'danger');
                                }
                              }}
                              className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-emerald-400 hover:border-emerald-500/30 transition-all cursor-pointer"
                              title="Send WhatsApp"
                            >
                              <MessageSquare className="h-4 w-4" />
                            </button>
                          </>
                        ) : (
                          <span className="text-[10px] text-slate-600 italic">No Invoice</span>
                        )}
                        <button
                          onClick={() => triggerDeleteSale(item)}
                          className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-red-400 hover:border-red-500/30 transition-all cursor-pointer"
                          title="Delete Record"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* RECORD SALE MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={() => setIsModalOpen(false)}></div>
          <div className="relative glass-card rounded-2xl w-full max-w-md overflow-hidden shadow-2xl border border-slate-800 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between p-5 border-b border-slate-800 bg-slate-900/50">
              <h3 className="text-md font-bold text-slate-100 flex items-center space-x-2">
                <ShoppingBag className="h-5 w-5 text-indigo-400" />
                <span>Log Sales Entry</span>
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-200 transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitSale}>
              <div className="p-6 space-y-4">
                {formError && (
                  <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-xl flex items-start space-x-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="space-y-1 text-left">
                  <label className="text-[11px] font-semibold text-slate-400">Select Customer Shop</label>
                  <AutocompleteDropdown
                    options={customers}
                    value={formData.customer_id}
                    onChange={handleCustomerChange}
                    labelKey="shop_name"
                    valueKey="id"
                    secondaryLabelKey="name"
                    placeholder="Search or select shop..."
                    required
                  />
                  {fieldErrors.customer_id && (
                    <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.customer_id}</p>
                  )}
                </div>

                <div className="space-y-1 text-left">
                  <label className="text-[11px] font-semibold text-slate-400">Select Product</label>
                  <AutocompleteDropdown
                    options={products.map(p => ({
                      ...p,
                      displayName: `${p.name} (${p.brand}) ${p.current_stock <= 0 ? '(Out of Stock)' : `- Stock: ${p.current_stock}`}`
                    }))}
                    value={formData.product_id}
                    onChange={handleProductChange}
                    labelKey="displayName"
                    valueKey="id"
                    placeholder="Search or select product..."
                    required
                  />
                  {fieldErrors.product_id && (
                    <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.product_id}</p>
                  )}
                </div>

                {/* Pre-pushed stock indicators */}
                {selectedProductDetails && (
                  <div className="p-3 bg-slate-900/60 border border-slate-850 rounded-xl flex items-center justify-between text-xs animate-in slide-in-from-top-1">
                    <div className="flex items-center space-x-1.5 text-slate-400">
                      <Layers className="h-3.5 w-3.5 text-indigo-400" />
                      <span>Available Stock:</span>
                    </div>
                    <span className="font-extrabold text-slate-200">{selectedProductDetails.current_stock} units</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400">Quantity Sold</label>
                    <input
                      type="number"
                      name="quantity_sold"
                      required
                      placeholder="e.g. 10"
                      value={formData.quantity_sold}
                      onChange={handleInputChange}
                      className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all ${
                        fieldErrors.quantity_sold ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                      }`}
                    />
                    {fieldErrors.quantity_sold && (
                      <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.quantity_sold}</p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400">Sale Date</label>
                    <input
                      type="date"
                      name="sale_date"
                      required
                      value={formData.sale_date}
                      onChange={handleInputChange}
                      className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all ${
                        fieldErrors.sale_date ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                      }`}
                    />
                    {fieldErrors.sale_date && (
                      <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.sale_date}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400">Selling Price</label>
                    <input
                      type="text"
                      disabled
                      value={sellingPrice ? `₹${sellingPrice.toFixed(2)}` : '-'}
                      className="w-full bg-slate-900/50 border border-slate-850 text-slate-400 text-xs rounded-xl px-3 py-2 focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400">Purchase Amount</label>
                    <input
                      type="text"
                      disabled
                      value={purchaseTotal ? `₹${purchaseTotal.toFixed(2)}` : '-'}
                      className="w-full bg-slate-900/50 border border-slate-850 text-slate-400 text-xs rounded-xl px-3 py-2 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400">Total Bill Amount</label>
                    <input
                      type="text"
                      disabled
                      value={totalBill ? `₹${totalBill.toFixed(2)}` : '-'}
                      className="w-full bg-slate-900/50 border border-slate-850 text-indigo-400 font-bold text-xs rounded-xl px-3 py-2 focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400">Amount Received</label>
                    <input
                      type="number"
                      name="amount_received"
                      placeholder="e.g. 100"
                      value={formData.amount_received}
                      onChange={handleInputChange}
                      className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all ${
                        fieldErrors.amount_received ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                      }`}
                    />
                    {fieldErrors.amount_received && (
                      <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.amount_received}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400">Due Amount</label>
                    <input
                      type="text"
                      disabled
                      value={dueAmount ? `₹${dueAmount.toFixed(2)}` : '₹0.00'}
                      className={`w-full bg-slate-900/50 border border-slate-850 font-bold text-xs rounded-xl px-3 py-2 focus:outline-none ${dueAmount > 0 ? 'text-amber-400' : 'text-emerald-400'}`}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400">Payment Due Date</label>
                    <input
                      type="date"
                      name="payment_due_date"
                      disabled={dueAmount <= 0.01}
                      required={dueAmount > 0.01}
                      value={formData.payment_due_date}
                      onChange={handleInputChange}
                      className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all disabled:opacity-30 ${
                        fieldErrors.payment_due_date ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                      }`}
                    />
                    {fieldErrors.payment_due_date && (
                      <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.payment_due_date}</p>
                    )}
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-400">Remarks / Transaction Notes</label>
                  <input
                    type="text"
                    name="remarks"
                    placeholder="Reference number, special price, notes..."
                    value={formData.remarks}
                    onChange={handleInputChange}
                    className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all ${
                      fieldErrors.remarks ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                    }`}
                  />
                  {fieldErrors.remarks && (
                    <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.remarks}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end space-x-3 p-5 border-t border-slate-800 bg-slate-900/50">
                <button
                  type="button"
                  onClick={() => {
                    setIsModalOpen(false);
                    setFormData(defaultForm);
                    setSelectedProductDetails(null);
                    setFieldErrors({});
                  }}
                  className="px-4 py-2 bg-slate-850 hover:bg-slate-800 text-slate-300 text-xs font-semibold rounded-lg transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formLoading}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg shadow-lg shadow-indigo-600/20 transition-all cursor-pointer disabled:opacity-50"
                >
                  {formLoading ? 'Saving...' : 'Record Sale'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Individual deletion dialog */}
      <ConfirmDialog
        isOpen={isConfirmDeleteOpen}
        onClose={() => setIsConfirmDeleteOpen(false)}
        onConfirm={() => {
          setVerifyMessage("Are you sure you want to delete this sales record? Please verify your administrator password to authorize this action.");
          setVerifyCallback(() => handleDeleteIndividualWithPassword);
          setIsVerifyOpen(true);
        }}
        title="Delete Sales Record"
        message="Are you sure you want to delete this sales record? The quantity sold will be restored back to the product's available stock."
      />

      {/* Date range deletion dialog */}
      <ConfirmDialog
        isOpen={isConfirmRangeDeleteOpen}
        onClose={() => setIsConfirmRangeDeleteOpen(false)}
        onConfirm={() => {
          setVerifyMessage(`Please verify your administrator password to delete sales records between ${rangeFrom} and ${rangeTo}.`);
          setVerifyCallback(() => handleDeleteRangeWithPassword);
          setIsVerifyOpen(true);
        }}
        title="Delete Period Sales"
        message="This will permanently delete all sales transactions between the selected dates and restore stock quantities. Continue?"
      />

      {/* Password verification */}
      <VerificationModal
        isOpen={isVerifyOpen}
        onClose={() => {
          setIsVerifyOpen(false);
          setVerifyCallback(null);
        }}
        onConfirm={verifyCallback}
        message={verifyMessage}
      />

      {/* Invoice preview modal */}
      <InvoicePreviewModal
        isOpen={isInvoiceModalOpen}
        onClose={() => {
          setIsInvoiceModalOpen(false);
          setSelectedSaleIdForInvoice(null);
        }}
        saleId={selectedSaleIdForInvoice}
        onPaymentSuccess={fetchSalesData}
      />
    </div>
  );
};

export default SalesEntry;
