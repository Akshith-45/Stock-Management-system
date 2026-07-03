import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import axiosInstance from '../utils/axiosInstance';
import InvoicePreviewModal from '../components/InvoicePreviewModal';
import {
  Wallet,
  Search,
  Calendar,
  X,
  MessageSquare,
  AlertTriangle,
  CheckCircle,
  DollarSign,
  Users,
  Clock,
  ArrowRight,
  FileText
} from 'lucide-react';

const OutstandingPayments = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const customerIdParam = searchParams.get('customerId');

  // Stats from dashboard/computations
  const [stats, setStats] = useState({
    outstandingAmount: 0,
    todayCollections: 0,
    todayDue: 0,
    overdueAmount: 0,
    pendingCustomers: 0
  });

  const [records, setRecords] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Filters and search
  const [selectedCustomerId, setSelectedCustomerId] = useState(customerIdParam || '');
  const [selectedStatus, setSelectedStatus] = useState('All'); // All, Pending, Overdue, Due Today, Paid
  const [searchTerm, setSearchTerm] = useState('');
  
  // Modal states
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [selectedSale, setSelectedSale] = useState(null);
  const [selectedSaleIdForInvoice, setSelectedSaleIdForInvoice] = useState(null);
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  
  // Payment Form
  const [paymentForm, setPaymentForm] = useState({
    amount_paid: '',
    payment_date: new Date().toISOString().split('T')[0],
    remarks: ''
  });
  const [paymentError, setPaymentError] = useState('');
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  // Toast notifications
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 4000);
  };

  const fetchInitialData = async () => {
    try {
      setLoading(true);
      
      // 1. Fetch dashboard data for collections KPIs
      const dashRes = await axiosInstance.get('/dashboard');
      if (dashRes.data.success) {
        setStats(dashRes.data.kpis);
      }

      // 2. Fetch dropdown customer list
      const custRes = await axiosInstance.get('/customers/dropdown');
      if (custRes.data.success) {
        setCustomers(custRes.data.customers);
      }

      await fetchRecords();
    } catch (err) {
      console.error(err);
      setError('Failed to fetch outstanding payment statistics.');
    } finally {
      setLoading(false);
    }
  };

  const fetchRecords = async () => {
    try {
      const params = {};
      if (selectedCustomerId) {
        params.customer_id = selectedCustomerId;
      }
      if (selectedStatus && selectedStatus !== 'All') {
        params.status = selectedStatus;
      }
      
      const response = await axiosInstance.get('/reports/outstanding', { params });
      if (response.data.success) {
        setRecords(response.data.data);
      }
    } catch (err) {
      console.error('Failed to load records:', err);
    }
  };

  useEffect(() => {
    fetchInitialData();
  }, [selectedCustomerId, selectedStatus]);

  // Sync state if search params change externally
  useEffect(() => {
    if (customerIdParam) {
      setSelectedCustomerId(customerIdParam);
    }
  }, [customerIdParam]);

  const handleOpenPaymentModal = (sale) => {
    setSelectedSale(sale);
    setPaymentForm({
      amount_paid: parseFloat(sale.due_amount).toFixed(2),
      payment_date: new Date().toISOString().split('T')[0],
      remarks: ''
    });
    setPaymentError('');
    setFieldErrors({});
    setIsPaymentModalOpen(true);
  };

  const validatePaymentForm = () => {
    const errors = {};
    const amt = parseFloat(paymentForm.amount_paid);
    if (paymentForm.amount_paid === undefined || paymentForm.amount_paid === null || String(paymentForm.amount_paid).trim() === '') {
      errors.amount_paid = 'Payment amount is required.';
    } else if (isNaN(amt) || amt <= 0) {
      errors.amount_paid = 'Please enter a valid payment amount greater than zero.';
    } else if (amt > parseFloat(selectedSale.due_amount) + 0.01) {
      errors.amount_paid = `Payment amount cannot exceed the remaining due amount of ₹${parseFloat(selectedSale.due_amount).toFixed(2)}.`;
    }

    if (!paymentForm.payment_date) {
      errors.payment_date = 'Payment date is required.';
    } else {
      const d = new Date(paymentForm.payment_date);
      if (isNaN(d.getTime())) {
        errors.payment_date = 'Enter a valid payment date.';
      }
    }

    if (paymentForm.remarks) {
      const remarksTrimmed = paymentForm.remarks.trim();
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
      }
      return false;
    }
    return true;
  };

  const handlePostPayment = async (e) => {
    e.preventDefault();
    setPaymentError('');
    if (!validatePaymentForm()) return;
    setPaymentLoading(true);

    const amt = parseFloat(paymentForm.amount_paid);

    try {
      const response = await axiosInstance.post('/payments', {
        sale_id: selectedSale.id,
        amount_paid: amt,
        payment_date: paymentForm.payment_date,
        remarks: paymentForm.remarks
      });

      if (response.data.success) {
        setIsPaymentModalOpen(false);
        showToast('Payment received and updated successfully!');
        
        // Refresh notifications
        window.dispatchEvent(new CustomEvent('refresh-notifications'));
        
        // Reload statistics and list
        fetchInitialData();
      }
    } catch (err) {
      setPaymentError(err.response?.data?.message || 'Error occurred while saving payment details.');
    } finally {
      setPaymentLoading(false);
    }
  };

  // WhatsApp reminder generator
  const sendWhatsAppReminder = (sale) => {
    const rawPhone = sale.customer_phone || '';
    // Format phone: strip non-digits. If length is 10, prefix with 91. If it starts with + just use it.
    let formattedPhone = rawPhone.replace(/\D/g, '');
    if (formattedPhone.length === 10) {
      formattedPhone = '91' + formattedPhone;
    }

    const saleDateStr = new Date(sale.sale_date).toLocaleDateString('en-IN');
    const dueDateStr = sale.payment_due_date ? new Date(sale.payment_due_date).toLocaleDateString('en-IN') : 'N/A';
    const totalBillFormatted = parseFloat(sale.total_bill).toLocaleString('en-IN', { minimumFractionDigits: 2 });
    const amountReceivedFormatted = parseFloat(sale.amount_received).toLocaleString('en-IN', { minimumFractionDigits: 2 });
    const dueAmountFormatted = parseFloat(sale.due_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 });

    const message = `Hello ${sale.customer_name},\n\nThis is a friendly reminder regarding your outstanding bill from *Thirumala Marketers*:\n\n*Invoice Details:*\n• Invoice ID: *SALE-${sale.id}*\n• Date: *${saleDateStr}*\n• Product purchased: *${sale.product_name}*\n• Total Invoice Amount: *₹${totalBillFormatted}*\n• Amount Paid so far: *₹${amountReceivedFormatted}*\n• *Outstanding Due Balance: ₹${dueAmountFormatted}*\n• Due Date: *${dueDateStr}*\n\nPlease arrange for the payment collection at your earliest convenience.\n\nThank you for your business!`;

    const encodedText = encodeURIComponent(message);
    const url = `https://web.whatsapp.com/send?phone=${formattedPhone}&text=${encodedText}`;
    window.open(url, '_blank');
  };

  // Filter local search text
  const filteredRecords = records.filter(rec => {
    const term = searchTerm.toLowerCase();
    if (!term) return true;
    return (
      (rec.customer_shop || '').toLowerCase().includes(term) ||
      (rec.customer_name || '').toLowerCase().includes(term) ||
      (rec.product_name || '').toLowerCase().includes(term) ||
      `sale-${rec.id}`.toLowerCase().includes(term)
    );
  });

  const clearCustomerFilter = () => {
    setSelectedCustomerId('');
    setSearchParams({});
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
          <h2 className="text-2xl font-bold text-slate-100">Outstanding Payments Center</h2>
          <p className="text-slate-400 text-xs mt-1">Monitor unpaid invoices, record customer payments, and issue WhatsApp reminders.</p>
        </div>
      </div>

      {/* Financial KPIs Widgets */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="glass-card rounded-2xl border border-slate-800 p-5 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-slate-500 font-semibold block uppercase">Total Outstanding</span>
            <span className="text-xl font-bold text-rose-400 mt-0.5 block">
              ₹{parseFloat(stats.outstandingAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
          </div>
          <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-400">
            <DollarSign className="h-5 w-5" />
          </div>
        </div>

        <div className="glass-card rounded-2xl border border-slate-800 p-5 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-slate-500 font-semibold block uppercase">Today's Collections</span>
            <span className="text-xl font-bold text-emerald-400 mt-0.5 block">
              ₹{parseFloat(stats.todayCollections || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
          </div>
          <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-400">
            <CheckCircle className="h-5 w-5" />
          </div>
        </div>

        <div className="glass-card rounded-2xl border border-slate-800 p-5 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-slate-500 font-semibold block uppercase">Due Today</span>
            <span className="text-xl font-bold text-amber-400 mt-0.5 block">
              ₹{parseFloat(stats.todayDue || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
          </div>
          <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-amber-400">
            <Clock className="h-5 w-5" />
          </div>
        </div>

        <div className="glass-card rounded-2xl border border-slate-800 p-5 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-slate-500 font-semibold block uppercase">Overdue Amount</span>
            <span className="text-xl font-bold text-red-400 mt-0.5 block">
              ₹{parseFloat(stats.overdueAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
          </div>
          <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400">
            <AlertTriangle className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* Filters and search panel */}
      <div className="glass-card rounded-2xl border border-slate-800 p-4 flex flex-wrap items-center gap-4 justify-between bg-slate-900/10">
        
        {/* Search */}
        <div className="relative w-full md:w-72">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
          <input
            type="text"
            placeholder="Search by ID, customer or product..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
          />
        </div>

        {/* Customer Select dropdown */}
        <div className="flex items-center space-x-3 w-full md:w-auto">
          <div className="flex items-center space-x-2 text-xs text-slate-400">
            <span>Customer Filter:</span>
          </div>
          <div className="relative flex items-center">
            <select
              value={selectedCustomerId}
              onChange={(e) => {
                setSelectedCustomerId(e.target.value);
                setSearchParams(e.target.value ? { customerId: e.target.value } : {});
              }}
              className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer min-w-[200px]"
            >
              <option value="">All Customer Shops</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.shop_name} ({c.name})
                </option>
              ))}
            </select>
            {selectedCustomerId && (
              <button
                onClick={clearCustomerFilter}
                className="absolute -right-7 p-1 text-slate-500 hover:text-slate-350 cursor-pointer"
                title="Clear Filter"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Tabs for status */}
        <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800 shrink-0">
          {['All', 'Pending', 'Overdue', 'Due Today', 'Paid'].map((status) => (
            <button
              key={status}
              onClick={() => setSelectedStatus(status)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                selectedStatus === status
                  ? 'bg-indigo-650 text-slate-100 shadow-md shadow-indigo-600/10'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* Grid List Table */}
      <div className="glass-card rounded-2xl border border-slate-800 overflow-hidden">
        {loading ? (
          <div className="p-12 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-indigo-500 mx-auto"></div>
            <p className="text-slate-500 text-xs mt-3">Loading invoices data...</p>
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="p-12 text-center">
            <Wallet className="h-12 w-12 text-slate-750 mx-auto mb-4 opacity-50" />
            <h4 className="text-slate-300 text-sm font-semibold">No Transactions Found</h4>
            <p className="text-slate-500 text-xs mt-1">No outstanding bills matched your selected filters.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-900/50 border-b border-slate-800 text-slate-400 text-[10px] font-bold uppercase tracking-wider">
                  <th className="py-4 px-6">Invoice ID / Date</th>
                  <th className="py-4 px-4">Customer Shop</th>
                  <th className="py-4 px-4">Product Details</th>
                  <th className="py-4 px-4 text-center">Due Date</th>
                  <th className="py-4 px-4 text-right">Total Bill</th>
                  <th className="py-4 px-4 text-right">Received</th>
                  <th className="py-4 px-4 text-right">Due Balance</th>
                  <th className="py-4 px-4 text-center">Status</th>
                  <th className="py-4 px-6 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-xs">
                {filteredRecords.map((item) => {
                  const isOverdue = item.payment_due_date && new Date(item.payment_due_date) < new Date() && item.payment_status !== 'Paid';
                  return (
                    <tr key={item.id} className="hover:bg-slate-900/20 transition-colors">
                      <td className="py-4 px-6">
                        <span className="font-semibold text-slate-200 block">SALE-{item.id}</span>
                        <span className="text-[10px] text-slate-500">{new Date(item.sale_date).toLocaleDateString('en-IN')}</span>
                      </td>
                      <td className="py-4 px-4">
                        <span className="font-semibold text-slate-200 block">{item.customer_shop}</span>
                        <span className="text-[10px] text-slate-400">Owner: {item.customer_name}</span>
                      </td>
                      <td className="py-4 px-4">
                        <span className="text-slate-300 block font-medium">{item.product_name}</span>
                        <span className="text-[10px] text-slate-500">Qty: {item.quantity_sold}</span>
                      </td>
                      <td className="py-4 px-4 text-center">
                        {item.payment_due_date ? (
                          <span className={`font-semibold ${isOverdue ? 'text-red-400' : 'text-slate-300'}`}>
                            {new Date(item.payment_due_date).toLocaleDateString('en-IN')}
                          </span>
                        ) : (
                          <span className="text-slate-600">-</span>
                        )}
                      </td>
                      <td className="py-4 px-4 text-right font-semibold text-slate-300">
                        ₹{parseFloat(item.total_bill).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-4 px-4 text-right text-emerald-450">
                        ₹{parseFloat(item.amount_received).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-4 px-4 text-right font-bold">
                        <span className={parseFloat(item.due_amount) > 0 ? "text-rose-400" : "text-emerald-400"}>
                          ₹{parseFloat(item.due_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-center">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold tracking-wide uppercase ${
                          item.payment_status === 'Paid'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/15'
                            : isOverdue
                            ? 'bg-red-500/10 text-red-400 border border-red-500/15'
                            : 'bg-rose-500/10 text-rose-400 border border-rose-500/15'
                        }`}>
                          {item.payment_status === 'Paid' ? 'Paid' : isOverdue ? 'Overdue' : 'Pending'}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-center">
                        <div className="flex items-center justify-center space-x-2">
                          <button
                            onClick={() => {
                              setSelectedSaleIdForInvoice(item.id);
                              setIsInvoiceModalOpen(true);
                            }}
                            className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-indigo-400 hover:border-indigo-500/30 transition-all cursor-pointer"
                            title="View/Print Invoice"
                          >
                            <FileText className="h-4 w-4" />
                          </button>
                          {item.payment_status !== 'Paid' && (
                            <>
                              <button
                                onClick={() => handleOpenPaymentModal(item)}
                                className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-indigo-500/20 text-indigo-400 hover:bg-indigo-650 hover:text-white transition-all cursor-pointer font-bold text-[10px]"
                                title="Collect Payment Amount"
                              >
                                Collect Pay
                              </button>
                              <button
                                onClick={() => sendWhatsAppReminder(item)}
                                className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-emerald-400 hover:border-emerald-500/30 transition-all cursor-pointer"
                                title="Send WhatsApp Reminders"
                              >
                                <MessageSquare className="h-4 w-4" />
                              </button>
                            </>
                          )}
                          {item.payment_status === 'Paid' && (
                            <span className="text-slate-600 text-xs italic">Cleared</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* COLLECT PAYMENT DIALOG MODAL */}
      {isPaymentModalOpen && selectedSale && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={() => setIsPaymentModalOpen(false)}></div>
          <div className="relative glass-card rounded-2xl w-full max-w-md overflow-hidden shadow-2xl border border-slate-800 animate-in fade-in zoom-in-95 duration-200">
            
            {/* Header */}
            <div className="flex items-center justify-between p-5 border-b border-slate-800 bg-slate-900/50">
              <h3 className="text-md font-bold text-slate-100 flex items-center space-x-2">
                <Wallet className="h-5 w-5 text-indigo-455" />
                <span>Receive Payment Amount</span>
              </h3>
              <button onClick={() => setIsPaymentModalOpen(false)} className="text-slate-400 hover:text-slate-200 transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handlePostPayment} className="space-y-4">
              <div className="p-6 space-y-4">
                
                {/* Summary Info */}
                <div className="bg-slate-950/40 p-4 rounded-xl border border-slate-900 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Retail Shop:</span>
                    <span className="font-semibold text-slate-300">{selectedSale.customer_shop}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Product Item:</span>
                    <span className="font-semibold text-slate-350">{selectedSale.product_name}</span>
                  </div>
                  <div className="h-px bg-slate-900 my-1"></div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Total Invoice:</span>
                    <span className="font-semibold text-slate-300">₹{parseFloat(selectedSale.total_bill).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Total Received:</span>
                    <span className="font-semibold text-emerald-400">₹{parseFloat(selectedSale.amount_received).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400 font-bold">Remaining Due:</span>
                    <span className="font-bold text-rose-400">₹{parseFloat(selectedSale.due_amount).toFixed(2)}</span>
                  </div>
                </div>

                {paymentError && (
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs flex items-start space-x-2">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{paymentError}</span>
                  </div>
                )}

                {/* Amount Paid */}
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-400">Amount Received (₹) *</label>
                  <input
                    type="number"
                    step="0.01"
                    name="amount_paid"
                    required
                    value={paymentForm.amount_paid}
                    onChange={(e) => {
                      setPaymentForm(prev => ({ ...prev, amount_paid: e.target.value }));
                      if (e.target.value.trim() !== '') {
                        setFieldErrors(prev => ({ ...prev, amount_paid: '' }));
                      }
                    }}
                    className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all ${
                      fieldErrors.amount_paid ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                    }`}
                    placeholder="Enter collected amount..."
                  />
                  {fieldErrors.amount_paid && (
                    <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.amount_paid}</p>
                  )}
                </div>

                {/* Date */}
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-400">Payment Collection Date *</label>
                  <div className="relative flex items-center">
                    <Calendar className="absolute left-3 h-4 w-4 text-slate-500" />
                    <input
                      type="date"
                      name="payment_date"
                      required
                      value={paymentForm.payment_date}
                      onChange={(e) => {
                        setPaymentForm(prev => ({ ...prev, payment_date: e.target.value }));
                        if (e.target.value.trim() !== '') {
                          setFieldErrors(prev => ({ ...prev, payment_date: '' }));
                        }
                      }}
                      className={`w-full bg-slate-900 border rounded-xl pl-9 pr-3 py-2 text-xs text-slate-200 focus:outline-none transition-all ${
                        fieldErrors.payment_date ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                      }`}
                    />
                  </div>
                  {fieldErrors.payment_date && (
                    <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.payment_date}</p>
                  )}
                </div>

                {/* Remarks */}
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-400">Collection Remarks</label>
                  <input
                    type="text"
                    name="remarks"
                    value={paymentForm.remarks}
                    onChange={(e) => {
                      setPaymentForm(prev => ({ ...prev, remarks: e.target.value }));
                      if (e.target.value.trim() !== '') {
                        setFieldErrors(prev => ({ ...prev, remarks: '' }));
                      }
                    }}
                    className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all ${
                      fieldErrors.remarks ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                    }`}
                    placeholder="E.g. Cash, UPI, Cheque"
                  />
                  {fieldErrors.remarks && (
                    <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.remarks}</p>
                  )}
                </div>

              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end space-x-3 p-5 border-t border-slate-800 bg-slate-900/50">
                <button
                  type="button"
                  onClick={() => setIsPaymentModalOpen(false)}
                  className="px-4 py-2 bg-slate-850 hover:bg-slate-800 text-slate-350 text-xs font-semibold rounded-lg transition-all"
                  disabled={paymentLoading}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-650 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg shadow-lg shadow-indigo-600/20 transition-all cursor-pointer flex items-center space-x-1"
                  disabled={paymentLoading}
                >
                  {paymentLoading ? (
                    <div className="animate-spin rounded-full h-3.5 w-3.5 border-t-2 border-b-2 border-white"></div>
                  ) : (
                    <>
                      <span>Submit Payment</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Invoice preview modal */}
      <InvoicePreviewModal
        isOpen={isInvoiceModalOpen}
        onClose={() => {
          setIsInvoiceModalOpen(false);
          setSelectedSaleIdForInvoice(null);
        }}
        saleId={selectedSaleIdForInvoice}
        onPaymentSuccess={fetchInitialData}
      />
    </div>
  );
};

export default OutstandingPayments;
