import React, { useState, useEffect } from 'react';
import axiosInstance from '../utils/axiosInstance';
import {
  X,
  Printer,
  Download,
  Link,
  ExternalLink,
  MessageSquare,
  DollarSign,
  AlertTriangle,
  History,
  Eye,
  Calendar,
  CheckCircle,
  Clock,
  MapPin,
  Phone,
  CornerDownRight,
  FileText
} from 'lucide-react';

const InvoicePreviewModal = ({ isOpen, onClose, saleId, onPaymentSuccess }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Navigation inside modal
  const [activeTab, setActiveTab] = useState('preview'); // preview, history, pay

  // Record payment form
  const [payForm, setPayForm] = useState({
    amount_paid: '',
    payment_date: new Date().toISOString().split('T')[0],
    remarks: ''
  });
  const [payError, setPayError] = useState('');
  const [payLoading, setPayLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  // Local Toast
  const [toastMsg, setToastMsg] = useState('');

  const triggerToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3000);
  };

  const fetchInvoiceDetails = async () => {
    try {
      setLoading(true);
      setError('');
      // Route is `/api/invoices/:id` which handles both invoice_id or sale_id
      const res = await axiosInstance.get(`/invoices/${saleId}`);
      if (res.data.success) {
        setData(res.data);
        
        // Pre-fill payment form with remaining due
        setPayForm({
          amount_paid: parseFloat(res.data.invoice.due_amount).toFixed(2),
          payment_date: new Date().toISOString().split('T')[0],
          remarks: ''
        });
      }
    } catch (err) {
      console.error(err);
      setError('Invoice detail statement could not be resolved.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && saleId) {
      setActiveTab('preview');
      fetchInvoiceDetails();
    }
  }, [isOpen, saleId]);

  if (!isOpen) return null;

  const validatePayForm = () => {
    const errors = {};
    const amt = parseFloat(payForm.amount_paid);
    if (isNaN(amt) || amt <= 0) {
      errors.amount_paid = 'Please enter a valid payment amount greater than zero.';
    } else if (amt > parseFloat(data.invoice.due_amount) + 0.01) {
      errors.amount_paid = `Payment amount cannot exceed the remaining due amount of ₹${data.invoice.due_amount.toFixed(2)}.`;
    }

    if (!payForm.payment_date) {
      errors.payment_date = 'Payment date is required.';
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
    setPayError('');
    if (!validatePayForm()) return;
    setPayLoading(true);

    const amt = parseFloat(payForm.amount_paid);

    try {
      const response = await axiosInstance.put('/invoices/payment', {
        invoice_id: data.invoice.id,
        amount_paid: amt,
        payment_date: payForm.payment_date,
        remarks: payForm.remarks
      });

      if (response.data.success) {
        triggerToast('Payment transaction recorded successfully!');
        if (onPaymentSuccess) onPaymentSuccess();
        
        // Refresh invoice status and history
        await fetchInvoiceDetails();
        setActiveTab('history');
      }
    } catch (err) {
      setPayError(err.response?.data?.message || 'Error recording payment.');
    } finally {
      setPayLoading(false);
    }
  };

  const handleWhatsAppSend = async () => {
    try {
      const res = await axiosInstance.post('/invoices/send-whatsapp', {
        invoice_id: data.invoice.id,
        client_url: window.location.origin
      });
      if (res.data.success) {
        window.open(res.data.whatsappUrl, '_blank');
      }
    } catch (err) {
      console.error(err);
      triggerToast('Failed to build WhatsApp message.');
    }
  };

  const handleCopyLink = () => {
    const publicUrl = `${window.location.origin}/invoice/public/${data.invoice.public_token}`;
    navigator.clipboard.writeText(publicUrl);
    triggerToast('Copied public invoice link!');
  };

  const handleOpenPublic = () => {
    const publicUrl = `${window.location.origin}/invoice/public/${data.invoice.public_token}`;
    window.open(publicUrl, '_blank');
  };

  const handleDownloadRedirect = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/invoices/download/${data.invoice.id}`, {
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
      a.download = `Invoice-${data.invoice.invoice_number}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error(error);
      triggerToast('Error downloading PDF: ' + error.message);
    }
  };

  const getStatusStyle = (status) => {
    switch (status) {
      case 'PAID':
        return 'bg-emerald-500/15 text-emerald-850 border border-emerald-500/30';
      case 'PARTIALLY PAID':
        return 'bg-amber-500/15 text-amber-850 border border-amber-500/30';
      case 'OVERDUE':
        return 'bg-red-500/15 text-red-850 border border-red-500/30';
      default:
        return 'bg-red-500/15 text-red-850 border border-red-500/30';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={onClose}></div>

      {/* Modal Container */}
      <div className="relative glass-card rounded-2xl w-full max-w-5xl h-[85vh] flex flex-col overflow-hidden shadow-2xl border border-slate-800 animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-800 bg-slate-900/50">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-400">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-md font-bold text-slate-100">Invoice Statement Preview</h3>
              <p className="text-[10px] text-slate-450">TM Official Invoicing & Inbound Payments Center</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200 transition-colors">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Local Toast Toast Msg */}
        {toastMsg && (
          <div className="absolute top-18 right-6 z-50 bg-indigo-600 border border-indigo-500/30 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-2xl animate-in slide-in-from-top-5 duration-300">
            {toastMsg}
          </div>
        )}

        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8">
            <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-indigo-500 mb-4"></div>
            <p className="text-slate-500 text-xs">Loading invoice sheet...</p>
          </div>
        ) : error || !data ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <AlertTriangle className="h-12 w-12 text-red-400 mb-4" />
            <p className="text-slate-400 text-sm font-semibold">{error || 'Could not fetch invoice statement.'}</p>
            <button onClick={fetchInvoiceDetails} className="mt-4 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold px-4 py-2 rounded-lg">Retry</button>
          </div>
        ) : (
          <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
            
            {/* Modal Navigation Sidebar */}
            <div className="w-full md:w-56 bg-slate-950/45 border-b md:border-b-0 md:border-r border-slate-850 p-4 space-y-1 flex flex-row md:flex-col shrink-0 overflow-x-auto md:overflow-x-visible">
              <button
                onClick={() => setActiveTab('preview')}
                className={`w-full flex items-center space-x-2 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === 'preview'
                    ? 'bg-indigo-600/10 text-indigo-400 border border-indigo-500/20'
                    : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                }`}
              >
                <Eye className="h-4.5 w-4.5" />
                <span>Invoice Statement</span>
              </button>
              
              <button
                onClick={() => setActiveTab('history')}
                className={`w-full flex items-center space-x-2 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === 'history'
                    ? 'bg-indigo-600/10 text-indigo-400 border border-indigo-500/20'
                    : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                }`}
              >
                <History className="h-4.5 w-4.5" />
                <span>Payment History</span>
              </button>

              {data.invoice.due_amount > 0 && (
                <button
                  onClick={() => setActiveTab('pay')}
                  className={`w-full flex items-center space-x-2 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    activeTab === 'pay'
                      ? 'bg-indigo-600/10 text-indigo-400 border border-indigo-500/20'
                      : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                  }`}
                >
                  <DollarSign className="h-4.5 w-4.5" />
                  <span>Receive Payment</span>
                </button>
              )}
            </div>

            {/* Tab Workspace Panel */}
            <div className="flex-1 overflow-y-auto p-6 bg-slate-900/10">
                           {/* Tab 1: PREVIEW */}
              {activeTab === 'preview' && (() => {
                const { invoice, paymentHistory } = data;
                const statusDetails = (() => {
                  switch (invoice.status) {
                    case 'PAID':
                      return { label: 'PAID', textClass: 'text-emerald-800', bgClass: 'bg-emerald-500/10 border-emerald-500/15' };
                    case 'PARTIALLY PAID':
                      return { label: 'PARTIALLY PAID', textClass: 'text-amber-800', bgClass: 'bg-amber-500/10 border-amber-500/15' };
                    case 'OVERDUE':
                      return { label: 'OVERDUE', textClass: 'text-red-800', bgClass: 'bg-red-500/10 border-red-500/15' };
                    default:
                      return { label: 'UNPAID', textClass: 'text-red-800', bgClass: 'bg-red-500/10 border-red-500/15' };
                  }
                })();

                return (
                  <div className="w-full flex justify-center overflow-x-auto p-2">                    {/* A4 Printable Sheet */}
                    <div className="print-page relative w-[794px] h-[1123px] bg-white text-slate-800 shadow-2xl overflow-hidden shrink-0 border border-slate-200 rounded-lg">
                      
                      {/* Letterhead Template Image */}
                      <img 
                        src="/invoice_template.png" 
                        className="absolute inset-0 w-full h-full object-fill z-0 pointer-events-none select-none" 
                        alt="Invoice Template" 
                      />

                      {/* Overlaid Billing Content */}
                      <div className="relative z-10 w-full h-full flex flex-col justify-between pt-[225px] pb-[95px] px-[55px] box-border text-[11.5px] text-left print:pt-[60mm] print:pb-[25mm] print:px-[15mm]">
                        
                        {/* Header Metadata Rows */}
                        <div className="space-y-6">
                          
                          {/* Customer and Reference Metadata Info */}
                          <div className="grid grid-cols-2 gap-6">
                            
                            {/* Billed To Customer Box */}
                            <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-2 text-left flex flex-col">
                              <span className="text-[9px] text-indigo-950 font-bold uppercase tracking-wider block border-b border-slate-200/60 pb-1.5">Billed To (Customer Details)</span>
                              <div className="space-y-1 flex-1 flex flex-col justify-center">
                                <h4 className="text-[13px] font-black text-slate-900">{invoice.customer_shop}</h4>
                                <p className="text-slate-600 font-medium">Owner: <span className="font-semibold text-slate-850">{invoice.customer_name}</span></p>
                                <p className="text-slate-600 font-medium">Contact: <span className="font-semibold text-slate-850">{invoice.customer_phone}</span></p>
                                <p className="text-slate-600 font-medium">Address: <span className="font-semibold text-slate-850">{invoice.customer_address}</span></p>
                                {invoice.customer_gst && invoice.customer_gst !== 'Not Provided' && (
                                  <p className="text-[9.5px] font-mono text-indigo-900 font-bold mt-1 bg-indigo-500/5 px-2 py-0.5 border border-indigo-500/10 rounded w-fit">
                                    GSTIN: {invoice.customer_gst}
                                  </p>
                                )}
                              </div>
                            </div>

                            {/* Reference Details Box */}
                            <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-2 text-left flex flex-col">
                              <span className="text-[9px] text-indigo-950 font-bold uppercase tracking-wider block border-b border-slate-200/60 pb-1.5">Invoice Details & Reference</span>
                              <div className="space-y-1.5 flex-1 flex flex-col justify-center">
                                <div className="flex justify-between">
                                  <span className="text-slate-500 font-medium">Invoice Number:</span>
                                  <span className="font-bold text-slate-900">{invoice.invoice_number}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-slate-500 font-medium">Invoice Date:</span>
                                  <span className="font-semibold text-slate-800">{new Date(invoice.created_at).toLocaleDateString('en-IN')}</span>
                                </div>
                                {invoice.payment_due_date && (
                                  <div className="flex justify-between">
                                    <span className="text-slate-500 font-medium">Due Date:</span>
                                    <span className="font-semibold text-slate-800">{new Date(invoice.payment_due_date).toLocaleDateString('en-IN')}</span>
                                  </div>
                                )}
                                <div className="flex justify-between items-center pt-0.5">
                                  <span className="text-slate-500 font-medium">Payment Status:</span>
                                  <span className={`inline-flex px-2 py-0.5 rounded text-[9px] font-bold tracking-wide uppercase ${statusDetails.bgClass} ${statusDetails.textClass}`}>
                                    {statusDetails.label}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Billed Items Table */}
                          <div className="space-y-1.5 pt-4">
                            <span className="text-[10px] text-indigo-900 font-bold uppercase tracking-wider block text-left">Billed Products List</span>
                            <div className="border border-slate-200 rounded-xl overflow-hidden">
                              <table className="w-full text-left border-collapse text-[11px]">
                                <thead>
                                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold uppercase text-[9px]">
                                    <th className="py-2.5 px-4 w-[5%] text-center border-r border-slate-200">S.No</th>
                                    <th className="py-2.5 px-4 w-[35%] border-r border-slate-200">Item Description</th>
                                    <th className="py-2.5 px-3 w-[12%] text-center border-r border-slate-200">Brand</th>
                                    <th className="py-2.5 px-3 w-[10%] text-right border-r border-slate-200">Rate</th>
                                    <th className="py-2.5 px-3 w-[8%] text-center border-r border-slate-200">Qty</th>
                                    <th className="py-2.5 px-3 w-[10%] text-right border-r border-slate-200">Taxable Val</th>
                                    <th className="py-2.5 px-3 w-[10%] text-right border-r border-slate-200">GST (18%)</th>
                                    <th className="py-2.5 px-4 w-[10%] text-right">Total</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-slate-800">
                                  <tr className="hover:bg-slate-55/20">
                                    <td className="py-3 px-4 w-[5%] text-center border-r border-slate-100">1</td>
                                    <td className="py-3 px-4 w-[35%] border-r border-slate-100">
                                      <span className="font-bold text-slate-900">{invoice.product_name}</span>
                                      {invoice.remarks && (
                                        <span className="text-[9px] text-slate-500 block italic mt-0.5">Note: {invoice.remarks}</span>
                                      )}
                                    </td>
                                    <td className="py-3 px-3 w-[12%] text-center text-slate-600 border-r border-slate-100">{invoice.product_brand}</td>
                                    <td className="py-3 px-3 w-[10%] text-right border-r border-slate-100">₹{invoice.selling_price.toFixed(2)}</td>
                                    <td className="py-3 px-3 w-[8%] text-center font-medium border-r border-slate-100">{invoice.quantity_sold}</td>
                                    <td className="py-3 px-3 w-[10%] text-right border-r border-slate-100">₹{invoice.subtotal.toFixed(2)}</td>
                                    <td className="py-3 px-3 w-[10%] text-right border-r border-slate-100">₹{invoice.gst_amount.toFixed(2)}</td>
                                    <td className="py-3 px-4 w-[10%] text-right font-black text-slate-950">₹{invoice.total_bill.toFixed(2)}</td>
                                  </tr>
                                </tbody>
                              </table>
                            </div>
                          </div>

                          {/* Invoicing Aggregates */}
                          <div className="grid grid-cols-2 gap-6 pt-4">
                            
                            {/* Bank / Policy Notes */}
                            <div className="space-y-1">
                              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block text-left">Terms & Payment Information:</span>
                              <div className="text-[10px] text-slate-500 space-y-0.5 leading-relaxed bg-slate-50 p-3.5 border border-slate-100 rounded-xl text-left">
                                <p className="font-bold text-slate-700 mb-1">Bank Account Transfer Details:</p>
                                <p>Bank: <span className="font-semibold text-slate-700">State Bank of India</span></p>
                                <p>Branch: <span className="font-semibold text-slate-700">Nizamabad (Main Branch)</span></p>
                                <p>A/c Name: <span className="font-semibold text-slate-700">THIRUMALA MARKETERS</span></p>
                                <p className="font-mono">GSTIN ID: <span className="font-semibold text-slate-700">36AOGPG9127A1Z9</span></p>
                                <p className="text-[9px] italic mt-1.5 border-t border-slate-200/60 pt-1">Please quote invoice ID for online UPI/NEFT transactions.</p>
                              </div>
                            </div>

                            {/* Summaries values */}
                            <div className="bg-slate-50 p-4 border border-slate-100 rounded-xl space-y-1.5 font-medium text-[11px] self-start text-left">
                              <div className="flex justify-between text-slate-600">
                                  <span>Taxable Amount (Subtotal):</span>
                                  <span>₹{invoice.subtotal.toFixed(2)}</span>
                                </div>
                                <div className="flex justify-between text-slate-600">
                                  <span>GST (Inclusive 18%):</span>
                                  <span>₹{invoice.gst_amount.toFixed(2)}</span>
                                </div>
                                <div className="flex justify-between text-[12px] font-bold text-slate-900 border-t border-slate-200/80 pt-1">
                                  <span>Grand Total Bill Amount:</span>
                                  <span>₹{invoice.total_bill.toFixed(2)}</span>
                                </div>
                                <div className="flex justify-between text-emerald-800 font-bold">
                                  <span>Total Amount Received:</span>
                                  <span>₹{invoice.amount_received.toFixed(2)}</span>
                                </div>
                                <div className="h-px bg-slate-200 my-1"></div>
                                <div className="flex justify-between text-[13px] font-black text-slate-950">
                                  <span>Remaining Due Balance:</span>
                                  <span className={invoice.due_amount > 0 ? "text-red-700" : "text-emerald-700"}>
                                    ₹{invoice.due_amount.toFixed(2)}
                                  </span>
                                </div>
                              </div>
                            </div>

                          </div>

                          {/* Bottom Row - History Log and Signature */}
                          <div className="space-y-4">
                            
                            {/* Payment history collection logs */}
                            {paymentHistory.length > 0 && (
                              <div className="space-y-1 print:break-inside-avoid">
                                <span className="text-[9.5px] text-slate-500 font-bold uppercase tracking-wider block text-left">Payment Collections Statement Timeline:</span>
                                <div className="border border-slate-200 rounded-xl overflow-hidden">
                                  <table className="w-full text-left border-collapse text-[10px]">
                                    <thead>
                                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[8px] tracking-wider">
                                        <th className="py-2 px-3 border-r border-slate-200">Collection Date</th>
                                        <th className="py-2 px-3 text-right border-r border-slate-200">Received Amount</th>
                                        <th className="py-2 px-3 text-right border-r border-slate-200">Remaining Due</th>
                                        <th className="py-2 px-3">Method / Remarks</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                      {paymentHistory.map((item) => (
                                        <tr key={item.id} className="hover:bg-slate-50/20">
                                          <td className="py-1.5 px-3 border-r border-slate-100">{new Date(item.received_date).toLocaleDateString('en-IN')}</td>
                                          <td className="py-1.5 px-3 text-right font-bold text-emerald-800 border-r border-slate-100">₹{item.received_amount.toFixed(2)}</td>
                                          <td className="py-1.5 px-3 text-right text-slate-500 border-r border-slate-100">₹{item.remaining_amount.toFixed(2)}</td>
                                          <td className="py-1.5 px-3 italic text-slate-600">{item.remarks || 'Cash/UPI Collection'}</td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            )}

                            {/* Footing sign block */}
                            <div className="flex justify-between items-end pt-4 print:break-inside-avoid">
                              <span className="text-[9.5px] text-slate-400 italic">This is a computer-generated billing statement.</span>
                              <div className="text-center w-[160px] space-y-4">
                                <div className="h-px bg-slate-300 w-full"></div>
                                <span className="text-[9.5px] text-slate-500 uppercase font-black tracking-wider block">Authorized Signatory</span>
                              </div>
                            </div>

                          </div>
                        </div>
                      </div>
                    </div>
                  );
              })()}

              {/* Tab 2: HISTORY */}
              {activeTab === 'history' && (
                <div className="space-y-4 max-w-3xl mx-auto">
                  <h4 className="text-sm font-bold text-slate-200 flex items-center space-x-2">
                    <History className="h-4.5 w-4.5 text-indigo-400" />
                    <span>Payment Collections History Statement</span>
                  </h4>
                  <div className="glass-card rounded-xl border border-slate-800 overflow-hidden bg-slate-950/20">
                    {data.paymentHistory.length === 0 ? (
                      <div className="p-10 text-center text-slate-500 text-xs italic">
                        No payments received yet for this invoice.
                      </div>
                    ) : (
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-slate-900 border-b border-slate-800 text-slate-500 font-bold uppercase text-[9px] tracking-wider">
                            <th className="py-3 px-4">Collection Date</th>
                            <th className="py-3 px-4 text-right">Received Amount</th>
                            <th className="py-3 px-4 text-right">Remaining Balance</th>
                            <th className="py-3 px-4">Collected By</th>
                            <th className="py-3 px-4">Remarks</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-850 text-slate-300">
                          {data.paymentHistory.map((item) => (
                            <tr key={item.id} className="hover:bg-slate-900/10">
                              <td className="py-3 px-4">{new Date(item.received_date).toLocaleDateString('en-IN')}</td>
                              <td className="py-3 px-4 text-right font-semibold text-emerald-400">₹{item.received_amount.toFixed(2)}</td>
                              <td className="py-3 px-4 text-right text-slate-400">₹{item.remaining_amount.toFixed(2)}</td>
                              <td className="py-3 px-4">{item.received_by}</td>
                              <td className="py-3 px-4 text-slate-500 italic max-w-[150px] truncate" title={item.remarks}>{item.remarks || '-'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>
              )}

              {/* Tab 3: RECORD PAYMENT */}
              {activeTab === 'pay' && (
                <div className="max-w-md mx-auto bg-slate-950 p-6 rounded-2xl border border-slate-850 space-y-4">
                  <h4 className="text-sm font-bold text-slate-200 flex items-center space-x-2">
                    <DollarSign className="h-4.5 w-4.5 text-emerald-450" />
                    <span>Record Payment Collection</span>
                  </h4>
                  
                  <div className="bg-slate-900 p-3 rounded-xl border border-slate-850 text-xs space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Invoice Number:</span>
                      <span className="font-bold text-slate-200">{data.invoice.invoice_number}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Original Total Bill:</span>
                      <span className="font-semibold text-slate-300">₹{data.invoice.total_bill.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-rose-400 font-bold">
                      <span>Remaining Due Amount:</span>
                      <span>₹{data.invoice.due_amount.toFixed(2)}</span>
                    </div>
                  </div>

                  {payError && (
                    <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs flex items-start space-x-2">
                      <AlertTriangle className="h-4.5 w-4.5 shrink-0 mt-0.5" />
                      <span>{payError}</span>
                    </div>
                  )}

                  <form onSubmit={handlePostPayment} className="space-y-4 text-xs">
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-slate-400">Received Amount (₹) *</label>
                      <input
                        type="number"
                        step="0.01"
                        name="amount_paid"
                        required
                        value={payForm.amount_paid}
                        onChange={(e) => {
                          setPayForm(prev => ({ ...prev, amount_paid: e.target.value }));
                          if (e.target.value.trim() !== '') {
                            setFieldErrors(prev => ({ ...prev, amount_paid: '' }));
                          }
                        }}
                        className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-slate-200 focus:outline-none transition-all ${
                          fieldErrors.amount_paid ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                        }`}
                        placeholder="Enter collected amount..."
                      />
                      {fieldErrors.amount_paid && (
                        <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.amount_paid}</p>
                      )}
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-slate-400">Payment Collection Date *</label>
                      <div className="relative flex items-center">
                        <Calendar className="absolute left-3 h-4 w-4 text-slate-500" />
                        <input
                          type="date"
                          name="payment_date"
                          required
                          value={payForm.payment_date}
                          onChange={(e) => {
                            setPayForm(prev => ({ ...prev, payment_date: e.target.value }));
                            if (e.target.value.trim() !== '') {
                              setFieldErrors(prev => ({ ...prev, payment_date: '' }));
                            }
                          }}
                          className={`w-full bg-slate-900 border rounded-xl pl-9 pr-3 py-2 text-slate-200 focus:outline-none transition-all ${
                            fieldErrors.payment_date ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                          }`}
                        />
                      </div>
                      {fieldErrors.payment_date && (
                        <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.payment_date}</p>
                      )}
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-slate-400">Collection Remarks</label>
                      <input
                        type="text"
                        name="remarks"
                        value={payForm.remarks}
                        onChange={(e) => setPayForm(prev => ({ ...prev, remarks: e.target.value }))}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-indigo-500"
                        placeholder="E.g. Cash, UPI, Cheque"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={payLoading}
                      className="w-full bg-indigo-650 hover:bg-indigo-500 text-white font-bold py-2.5 rounded-xl shadow-lg transition-all cursor-pointer flex items-center justify-center space-x-2"
                    >
                      {payLoading ? (
                        <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-white"></div>
                      ) : (
                        <>
                          <span>Submit Collection</span>
                          <CornerDownRight className="h-4 w-4" />
                        </>
                      )}
                    </button>
                  </form>
                </div>
              )}

            </div>

          </div>
        )}

        {/* Footer Actions (Preview, Copy, Print, WhatsApp) */}
        {!loading && !error && data && (
          <div className="p-4 border-t border-slate-800 bg-slate-950/60 flex flex-wrap gap-2 items-center justify-between print:hidden">
            <div className="flex space-x-2">
              <button
                onClick={handleDownloadRedirect}
                className="bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-300 text-xs font-semibold px-4 py-2.5 rounded-xl flex items-center space-x-2 transition-colors cursor-pointer"
                title="Download A4 Invoice PDF"
              >
                <Download className="h-4 w-4 text-indigo-400" />
                <span>Download PDF</span>
              </button>
              
              <button
                onClick={handleOpenPublic}
                className="bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-300 text-xs font-semibold px-4 py-2.5 rounded-xl flex items-center space-x-2 transition-colors cursor-pointer"
                title="View Customer Public Link"
              >
                <ExternalLink className="h-4 w-4 text-indigo-455" />
                <span>Open Public</span>
              </button>

              <button
                onClick={handleCopyLink}
                className="bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-300 text-xs font-semibold px-4 py-2.5 rounded-xl flex items-center space-x-2 transition-colors cursor-pointer"
                title="Copy Public Link URL"
              >
                <Link className="h-4 w-4 text-indigo-455" />
                <span>Copy Link</span>
              </button>
            </div>

            <div className="flex space-x-2">
              <button
                onClick={handleWhatsAppSend}
                className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-4.5 py-2.5 rounded-xl flex items-center space-x-2 shadow-lg shadow-emerald-600/10 transition-colors cursor-pointer"
                title="Send Invoice reminder via WhatsApp"
              >
                <MessageSquare className="h-4 w-4" />
                <span>Send WhatsApp</span>
              </button>

              <button
                onClick={onClose}
                className="px-4 py-2.5 bg-slate-850 hover:bg-slate-800 text-slate-300 text-xs font-semibold rounded-xl transition-all"
              >
                Close Preview
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export default InvoicePreviewModal;
