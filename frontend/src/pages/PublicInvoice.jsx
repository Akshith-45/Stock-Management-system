import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { 
  FileText, 
  Printer, 
  Download, 
  Calendar, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  Phone, 
  MapPin, 
  FileCheck
} from 'lucide-react';

const PublicInvoice = () => {
  const { token } = useParams();
  const [searchParams] = useSearchParams();
  const shouldPrint = searchParams.get('print') === 'true';

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchInvoice = async () => {
      try {
        setLoading(true);
        // Using raw axios to prevent redirect if token auth fails (public route doesn't need auth headers!)
        const response = await axios.get(`http://localhost:5000/api/public/invoice/${token}`);
        if (response.data.success) {
          setData(response.data);
        }
      } catch (err) {
        console.error(err);
        setError('Invoice not found or public access link expired.');
      } finally {
        setLoading(false);
      }
    };
    fetchInvoice();
  }, [token]);

  // Handle auto-printing if ?print=true parameter is present
  useEffect(() => {
    if (data && shouldPrint) {
      const timer = setTimeout(() => {
        window.print();
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [data, shouldPrint]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-slate-100">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-indigo-500 mb-4"></div>
        <p className="text-slate-400 text-xs">Loading invoice statement...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-slate-100">
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-center max-w-sm">
          <AlertCircle className="h-10 w-10 text-red-400 mx-auto mb-3" />
          <h4 className="font-bold text-slate-200">Access Denied</h4>
          <p className="text-slate-400 text-xs mt-2">{error || 'Could not load the invoice.'}</p>
        </div>
      </div>
    );
  }

  const { invoice, paymentHistory } = data;

  const getStatusDetails = (status) => {
    switch (status) {
      case 'PAID':
        return { label: 'PAID', textClass: 'text-emerald-800', bgClass: 'bg-emerald-500/10 border-emerald-500/15' };
      case 'PARTIALLY PAID':
        return { label: 'PARTIALLY PAID', textClass: 'text-amber-800', bgClass: 'bg-amber-500/10 border-amber-500/15' };
      case 'OVERDUE':
        return { label: 'OVERDUE', textClass: 'text-red-800', bgClass: 'bg-red-500/10 border-red-500/15' };
      default:
        return { label: 'UNPAID', textClass: 'text-red-800', bgClass: 'bg-red-500/10 border-red-500/15' };
    }
  };

  const status = getStatusDetails(invoice.status);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 pb-12 font-sans selection:bg-indigo-500/30 print:bg-white print:text-slate-900 print:pb-0">
      
      {/* Client Quick Action Bar (Hidden in print mode) */}
      <div className="max-w-4xl mx-auto p-4 flex justify-between items-center print:hidden border-b border-slate-900 bg-slate-950/80 sticky top-0 backdrop-blur-md z-10">
        <div className="flex items-center space-x-2.5">
          <div className="bg-indigo-600 p-2 rounded-xl text-white shadow-lg shadow-indigo-600/30">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-slate-100">{invoice.invoice_number}</h1>
            <p className="text-[10px] text-slate-500">Invoice Statement</p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={() => window.print()}
            className="bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-300 text-xs font-semibold px-4.5 py-2.5 rounded-xl flex items-center space-x-2 transition-colors cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            <span>Print / Save PDF</span>
          </button>
        </div>
      </div>

      {/* Invoice Layout Page Wrapper */}
      <div className="flex-1 w-full flex items-center justify-center p-6 md:p-10 print:p-0">
        
        {/* A4 Printable Sheet */}
        <div className="print-page relative w-[794px] h-[1123px] bg-white text-slate-800 shadow-2xl overflow-hidden print:w-[210mm] print:h-[297mm] print:shadow-none print:m-0 print:border-none">
          
          {/* Letterhead Template Image */}
          <img 
            src="/invoice_template.png" 
            className="absolute inset-0 w-full h-full object-fill z-0 pointer-events-none select-none" 
            alt="Invoice Template" 
          />

          {/* Overlaid Billing Content */}
          <div className="relative z-10 w-full h-full flex flex-col justify-between pt-[225px] pb-[95px] px-[55px] box-border text-[11.5px] print:pt-[60mm] print:pb-[25mm] print:px-[15mm]">
            
            {/* Header Metadata Rows */}
            <div className="space-y-6">
              
              {/* Customer and Reference Metadata Info */}
              <div className="grid grid-cols-2 gap-6">
                
                {/* Billed To Customer Box */}
                <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-2 text-left flex flex-col">
                  <span className="text-[9px] text-indigo-950 font-bold uppercase tracking-wider block border-b border-slate-200/60 pb-1.5">Billed To (Customer Details)</span>
                  <div className="space-y-1 flex-1 flex flex-col justify-center">
                    <h4 className="text-[13px] font-black text-slate-900">{invoice.customer_shop}</h4>
                    <p className="text-slate-600 font-medium">Owner: <span className="font-semibold text-slate-800">{invoice.customer_name}</span></p>
                    <p className="text-slate-600 font-medium">Contact: <span className="font-semibold text-slate-800">{invoice.customer_phone}</span></p>
                    <p className="text-slate-600 font-medium">Address: <span className="font-semibold text-slate-800">{invoice.customer_address}</span></p>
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
                      <span className={`inline-flex px-2 py-0.5 rounded text-[9px] font-bold tracking-wide uppercase ${status.bgClass} ${status.textClass}`}>
                        {status.label}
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
                      <tr className="hover:bg-slate-50/20">
                        <td className="py-3 px-4 w-[5%] text-center border-r border-slate-100">1</td>
                        <td className="py-3 px-4 w-[35%] border-r border-slate-100">
                          <span className="font-bold text-slate-900">{invoice.product_name}</span>
                          {invoice.remarks && (
                            <span className="text-[9px] text-slate-500 block italic mt-0.5">Note: {invoice.remarks}</span>
                          )}
                        </td>
                        <td className="py-3 px-3 w-[12%] text-center text-slate-650 border-r border-slate-100">{invoice.product_brand}</td>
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
    </div>
  );
};

export default PublicInvoice;
