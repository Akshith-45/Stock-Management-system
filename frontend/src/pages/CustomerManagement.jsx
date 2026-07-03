import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axiosInstance from '../utils/axiosInstance';
import ConfirmDialog from '../components/ConfirmDialog';
import VerificationModal from '../components/VerificationModal';
import InvoicePreviewModal from '../components/InvoicePreviewModal';
import {
  Users,
  Plus,
  Edit2,
  Trash2,
  Eye,
  ShoppingBag,
  MapPin,
  Phone,
  FileText,
  AlertCircle,
  Wallet,
  X
} from 'lucide-react';

const CustomerManagement = () => {
  const navigate = useNavigate();
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Filters state
  const [searchTerm, setSearchTerm] = useState('');

  // Modal states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [selectedSaleIdForInvoice, setSelectedSaleIdForInvoice] = useState(null);
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [purchaseHistory, setPurchaseHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Delete Confirmation state
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [customerToDelete, setCustomerToDelete] = useState(null);
  const [isVerifyOpen, setIsVerifyOpen] = useState(false);
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 4000);
  };

  // Form states
  const defaultForm = {
    name: '',
    shop_name: '',
    phone_number: '',
    address: '',
    gst_number: '',
    notes: ''
  };
  const [formData, setFormData] = useState(defaultForm);
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [formLoading, setFormLoading] = useState(false);

  const fetchCustomers = async () => {
    try {
      setLoading(true);
      const params = {};
      if (searchTerm) params.search = searchTerm;

      const response = await axiosInstance.get('/customers', { params });
      if (response.data.success) {
        setCustomers(response.data.customers);
      }
    } catch (err) {
      setError('Failed to fetch customer list. Check connection.');
    } finally {
      setLoading(false);
    }
  };

  const handlePaymentSuccess = async () => {
    fetchCustomers();
    if (selectedCustomer) {
      try {
        const response = await axiosInstance.get(`/customers/${selectedCustomer.id}`);
        if (response.data.success) {
          setSelectedCustomer(response.data.customer);
          setPurchaseHistory(response.data.purchaseHistory);
        }
      } catch (err) {
        console.error('Failed to refresh customer detailed info:', err);
      }
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  // Handle Global Search Events
  useEffect(() => {
    const handleGlobalSearch = (e) => {
      setSearchTerm(e.detail);
    };
    window.addEventListener('global-search', handleGlobalSearch);

    return () => {
      window.removeEventListener('global-search', handleGlobalSearch);
    };
  }, []);

  // Fetch customers when search term changes (debounced/handled by typing check)
  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      fetchCustomers();
    }, 300);

    return () => clearTimeout(delayDebounceFn);
  }, [searchTerm]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    if (value.trim() !== '') {
      setFieldErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  const validateCustomerForm = () => {
    const errors = {};
    const nameRegex = /^[a-zA-Z0-9\s&\-\.]+$/;

    // Validate Customer Name
    const trimmedName = formData.name.trim();
    if (!trimmedName) {
      errors.name = 'Customer name is required.';
    } else if (trimmedName.length < 3) {
      errors.name = 'Customer name must be at least 3 characters.';
    } else if (trimmedName.length > 100) {
      errors.name = 'Customer name cannot exceed 100 characters.';
    } else if (!nameRegex.test(trimmedName)) {
      errors.name = 'Customer name can only contain letters, numbers, spaces, &, -, and .';
    } else if (/[<>]/g.test(trimmedName)) {
      errors.name = 'Customer name cannot contain HTML tags.';
    }

    // Validate Shop Name
    const trimmedShop = formData.shop_name.trim();
    if (!trimmedShop) {
      errors.shop_name = 'Shop name is required.';
    } else if (trimmedShop.length < 3) {
      errors.shop_name = 'Shop name must be at least 3 characters.';
    } else if (trimmedShop.length > 100) {
      errors.shop_name = 'Shop name cannot exceed 100 characters.';
    } else if (!nameRegex.test(trimmedShop)) {
      errors.shop_name = 'Shop name can only contain letters, numbers, spaces, &, -, and .';
    } else if (/[<>]/g.test(trimmedShop)) {
      errors.shop_name = 'Shop name cannot contain HTML tags.';
    }

    // Validate Phone Number
    const trimmedPhone = formData.phone_number.trim();
    if (!trimmedPhone) {
      errors.phone_number = 'Phone number is required.';
    } else if (!/^[1-9]\d{9}$/.test(trimmedPhone)) {
      errors.phone_number = 'Enter a valid 10-digit phone number.';
    } else if (trimmedPhone === '0000000000') {
      errors.phone_number = 'Enter a valid 10-digit phone number.';
    }

    // Validate Address
    const trimmedAddress = formData.address.trim();
    if (!trimmedAddress) {
      errors.address = 'Address is required.';
    } else if (trimmedAddress.length < 10) {
      errors.address = 'Address must be at least 10 characters.';
    } else if (trimmedAddress.length > 500) {
      errors.address = 'Address cannot exceed 500 characters.';
    } else if (/[<>]/g.test(trimmedAddress)) {
      errors.address = 'Address cannot contain HTML tags.';
    } else if (/javascript:/i.test(trimmedAddress) || /<script/i.test(trimmedAddress)) {
      errors.address = 'Address cannot contain scripts.';
    }

    // Validate GST
    if (formData.gst_number && formData.gst_number.trim() && formData.gst_number.trim() !== 'Not Provided') {
      const gstTrimmed = formData.gst_number.trim().toUpperCase();
      const gstRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[A-Z0-9]{3}$/;
      if (!gstRegex.test(gstTrimmed)) {
        errors.gst_number = 'Enter a valid GST Number.';
      }
    }

    // Validate Notes
    if (formData.notes) {
      const trimmedNotes = formData.notes.trim();
      if (trimmedNotes.length > 500) {
        errors.notes = 'Notes cannot exceed 500 characters.';
      } else if (/[<>]/g.test(trimmedNotes)) {
        errors.notes = 'Notes cannot contain HTML tags.';
      } else if (/javascript:/i.test(trimmedNotes) || /<script/i.test(trimmedNotes)) {
        errors.notes = 'Notes cannot contain scripts.';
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

  const handleCreateCustomer = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!validateCustomerForm()) return;
    setFormLoading(true);

    try {
      const response = await axiosInstance.post('/customers', {
        ...formData,
        name: formData.name.trim(),
        shop_name: formData.shop_name.trim(),
        phone_number: formData.phone_number.trim(),
        address: formData.address.trim(),
        gst_number: formData.gst_number ? formData.gst_number.trim() : '',
        notes: formData.notes ? formData.notes.trim() : ''
      });
      if (response.data.success) {
        setIsAddModalOpen(false);
        setFormData(defaultForm);
        fetchCustomers();
        showToast('Customer registered successfully.');
      }
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to register customer.');
    } finally {
      setFormLoading(false);
    }
  };

  const handleOpenEdit = (customer) => {
    setSelectedCustomer(customer);
    setFormError('');
    setFieldErrors({});
    setFormData({
      name: customer.name,
      shop_name: customer.shop_name,
      phone_number: customer.phone_number,
      address: customer.address,
      gst_number: customer.gst_number || '',
      notes: customer.notes || ''
    });
    setIsEditModalOpen(true);
  };

  const handleEditCustomer = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!validateCustomerForm()) return;
    setFormLoading(true);

    try {
      const response = await axiosInstance.put(`/customers/${selectedCustomer.id}`, {
        ...formData,
        name: formData.name.trim(),
        shop_name: formData.shop_name.trim(),
        phone_number: formData.phone_number.trim(),
        address: formData.address.trim(),
        gst_number: formData.gst_number ? formData.gst_number.trim() : '',
        notes: formData.notes ? formData.notes.trim() : ''
      });
      if (response.data.success) {
        setIsEditModalOpen(false);
        setSelectedCustomer(null);
        setFormData(defaultForm);
        fetchCustomers();
        showToast('Customer details updated successfully.');
      }
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to update customer.');
    } finally {
      setFormLoading(false);
    }
  };

  const handleOpenView = async (customer) => {
    setSelectedCustomer(customer);
    setIsViewModalOpen(true);
    setLoadingHistory(true);
    setPurchaseHistory([]);

    try {
      const response = await axiosInstance.get(`/customers/${customer.id}`);
      if (response.data.success) {
        setPurchaseHistory(response.data.purchaseHistory);
      }
    } catch (err) {
      console.error('Failed to load purchase history:', err);
    } finally {
      setLoadingHistory(false);
    }
  };

  const triggerDelete = (customer) => {
    setCustomerToDelete(customer);
    setIsConfirmOpen(true);
  };

  const handleDeleteCustomerWithPassword = async (password) => {
    if (!customerToDelete) return;
    const response = await axiosInstance.delete(`/customers/${customerToDelete.id}`, {
      headers: { 'x-admin-password': password }
    });
    if (response.data.success) {
      fetchCustomers();
      showToast(`Customer "${customerToDelete.shop_name}" deleted successfully.`);
      setCustomerToDelete(null);
    }
  };

  return (
    <div className="flex-1 p-6 space-y-6 overflow-y-auto">
      
      {/* Header controls */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-100">Customer Directory</h2>
          <p className="text-slate-400 text-xs mt-1">Manage retail buyers and inspect purchasing metrics.</p>
        </div>
        <button
          onClick={() => {
            setFormData(defaultForm);
            setFormError('');
            setFieldErrors({});
            setIsAddModalOpen(true);
          }}
          className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold px-4 py-3 rounded-xl flex items-center space-x-2 shadow-lg shadow-indigo-600/25 cursor-pointer self-start md:self-auto"
        >
          <Plus className="h-4.5 w-4.5" />
          <span>Add New Customer</span>
        </button>
      </div>

      {/* Customer profiles list */}
      <div className="glass-card rounded-2xl border border-slate-800 overflow-hidden">
        {loading ? (
          <div className="p-12 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-indigo-500 mx-auto"></div>
            <p className="text-slate-500 text-xs mt-3">Loading directories...</p>
          </div>
        ) : customers.length === 0 ? (
          <div className="p-12 text-center">
            <Users className="h-12 w-12 text-slate-700 mx-auto mb-4 opacity-50" />
            <h4 className="text-slate-300 text-sm font-semibold">No Customers Registered</h4>
            <p className="text-slate-500 text-xs mt-1">Add a new retail customer shop to register sales.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-900/50 border-b border-slate-800 text-slate-400 text-[10px] font-bold uppercase tracking-wider">
                  <th className="py-4 px-6">Shop details</th>
                  <th className="py-4 px-4">Contact Info</th>
                  <th className="py-4 px-4 text-right">Total Purchases</th>
                  <th className="py-4 px-4 text-right">Outstanding Balance</th>
                  <th className="py-4 px-4 text-center">Status</th>
                  <th className="py-4 px-6 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {customers.map((cust) => (
                  <tr key={cust.id} className="hover:bg-slate-900/20 transition-colors">
                    <td className="py-4 px-6">
                      <span className="font-semibold text-sm text-slate-200 block">{cust.shop_name}</span>
                      <span className="text-[10px] text-slate-400 block mt-0.5">Owner: {cust.name}</span>
                      <span className="text-[9px] text-slate-500">ID: CUST-{cust.id}</span>
                    </td>
                    <td className="py-4 px-4 text-xs text-slate-300">
                      <div className="flex flex-col space-y-1">
                        <span className="flex items-center space-x-1">
                          <Phone className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                          <span>{cust.phone_number}</span>
                        </span>
                        {cust.gst_number && (
                          <span className="text-[9px] font-mono text-indigo-400 bg-indigo-500/10 px-1.5 py-0.5 rounded border border-indigo-500/15 w-fit">
                            GST: {cust.gst_number}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-4 px-4 text-right text-xs font-semibold text-slate-300">
                      ₹{parseFloat(cust.total_purchases || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-4 px-4 text-right text-xs font-semibold text-slate-350">
                      <span className={parseFloat(cust.outstanding_balance || 0) > 0 ? "text-rose-450 font-bold" : "text-emerald-450"}>
                        ₹{parseFloat(cust.outstanding_balance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-center">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold tracking-wide uppercase ${
                        parseFloat(cust.outstanding_balance || 0) > 0
                          ? 'bg-rose-500/10 text-rose-400 border border-rose-500/15'
                          : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/15'
                      }`}>
                        {parseFloat(cust.outstanding_balance || 0) > 0 ? `Pending (${cust.pending_bills_count || 0})` : 'Paid'}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-center">
                      <div className="flex items-center justify-center space-x-2">
                        <button
                          onClick={() => handleOpenView(cust)}
                          className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-indigo-400 hover:border-indigo-500/30 transition-all cursor-pointer"
                          title="View Buyer Profile"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => navigate(`/outstanding?customerId=${cust.id}`)}
                          className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-emerald-400 hover:border-emerald-500/30 transition-all cursor-pointer"
                          title="View Outstanding Payments"
                        >
                          <Wallet className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleOpenEdit(cust)}
                          className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-amber-400 hover:border-amber-500/30 transition-all cursor-pointer"
                          title="Edit Details"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => triggerDelete(cust)}
                          className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-red-400 hover:border-red-500/30 transition-all cursor-pointer"
                          title="Delete Account"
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

      {/* ADD CUSTOMER MODAL */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={() => setIsAddModalOpen(false)}></div>
          <div className="relative glass-card rounded-2xl w-full max-w-md overflow-hidden shadow-2xl border border-slate-800 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between p-5 border-b border-slate-800 bg-slate-900/50">
              <h3 className="text-md font-bold text-slate-100 flex items-center space-x-2">
                <Users className="h-5 w-5 text-indigo-400" />
                <span>Add Retail Customer</span>
              </h3>
              <button onClick={() => setIsAddModalOpen(false)} className="text-slate-400 hover:text-slate-200 transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCustomer}>
              <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
                {formError && (
                  <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-xl flex items-start space-x-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400">Shop Name</label>
                    <input
                      type="text"
                      name="shop_name"
                      required
                      placeholder="e.g. Thirumala Retailers"
                      value={formData.shop_name}
                      onChange={handleInputChange}
                      className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all ${
                        fieldErrors.shop_name ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                      }`}
                    />
                    {fieldErrors.shop_name && (
                      <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.shop_name}</p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400">Owner Name</label>
                    <input
                      type="text"
                      name="name"
                      required
                      placeholder="e.g. Praveen Kumar"
                      value={formData.name}
                      onChange={handleInputChange}
                      className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all ${
                        fieldErrors.name ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                      }`}
                    />
                    {fieldErrors.name && (
                      <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.name}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400">Phone Number</label>
                    <input
                      type="text"
                      name="phone_number"
                      required
                      placeholder="e.g. 9876543210"
                      value={formData.phone_number}
                      onChange={handleInputChange}
                      className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all ${
                        fieldErrors.phone_number ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                      }`}
                    />
                    {fieldErrors.phone_number && (
                      <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.phone_number}</p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400">GSTIN (Optional)</label>
                    <input
                      type="text"
                      name="gst_number"
                      placeholder="e.g. 29AAAAA1111A1Z1"
                      value={formData.gst_number}
                      onChange={handleInputChange}
                      className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all ${
                        fieldErrors.gst_number ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                      }`}
                    />
                    {fieldErrors.gst_number && (
                      <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.gst_number}</p>
                    )}
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-400">Address Details</label>
                  <textarea
                    name="address"
                    required
                    rows="3"
                    placeholder="Full postal address..."
                    value={formData.address}
                    onChange={handleInputChange}
                    className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all resize-none ${
                      fieldErrors.address ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                    }`}
                  ></textarea>
                  {fieldErrors.address && (
                    <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.address}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-400">Additional Remarks / Notes</label>
                  <input
                    type="text"
                    name="notes"
                    placeholder="Credit lines, preferences, etc."
                    value={formData.notes}
                    onChange={handleInputChange}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end space-x-3 p-5 border-t border-slate-800 bg-slate-900/50">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddModalOpen(false);
                    setFormData(defaultForm);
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
                  {formLoading ? 'Saving...' : 'Register Customer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT CUSTOMER MODAL */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={() => setIsEditModalOpen(false)}></div>
          <div className="relative glass-card rounded-2xl w-full max-w-md overflow-hidden shadow-2xl border border-slate-800 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between p-5 border-b border-slate-800 bg-slate-900/50">
              <h3 className="text-md font-bold text-slate-100 flex items-center space-x-2">
                <Edit2 className="h-5 w-5 text-indigo-400" />
                <span>Edit Customer Profile</span>
              </h3>
              <button onClick={() => setIsEditModalOpen(false)} className="text-slate-400 hover:text-slate-200 transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleEditCustomer}>
              <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
                {formError && (
                  <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-xl flex items-start space-x-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400">Shop Name</label>
                    <input
                      type="text"
                      name="shop_name"
                      required
                      value={formData.shop_name}
                      onChange={handleInputChange}
                      className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all ${
                        fieldErrors.shop_name ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                      }`}
                    />
                    {fieldErrors.shop_name && (
                      <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.shop_name}</p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400">Owner Name</label>
                    <input
                      type="text"
                      name="name"
                      required
                      value={formData.name}
                      onChange={handleInputChange}
                      className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all ${
                        fieldErrors.name ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                      }`}
                    />
                    {fieldErrors.name && (
                      <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.name}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400">Phone Number</label>
                    <input
                      type="text"
                      name="phone_number"
                      required
                      value={formData.phone_number}
                      onChange={handleInputChange}
                      className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all ${
                        fieldErrors.phone_number ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                      }`}
                    />
                    {fieldErrors.phone_number && (
                      <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.phone_number}</p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400">GSTIN (Optional)</label>
                    <input
                      type="text"
                      name="gst_number"
                      value={formData.gst_number}
                      onChange={handleInputChange}
                      className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all ${
                        fieldErrors.gst_number ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                      }`}
                    />
                    {fieldErrors.gst_number && (
                      <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.gst_number}</p>
                    )}
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-400">Address Details</label>
                  <textarea
                    name="address"
                    required
                    rows="3"
                    value={formData.address}
                    onChange={handleInputChange}
                    className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all resize-none ${
                      fieldErrors.address ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                    }`}
                  ></textarea>
                  {fieldErrors.address && (
                    <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.address}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-400">Additional Remarks / Notes</label>
                  <input
                    type="text"
                    name="notes"
                    value={formData.notes}
                    onChange={handleInputChange}
                    className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all ${
                      fieldErrors.notes ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                    }`}
                  />
                  {fieldErrors.notes && (
                    <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.notes}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end space-x-3 p-5 border-t border-slate-800 bg-slate-900/50">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditModalOpen(false);
                    setFormData(defaultForm);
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
                  {formLoading ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* VIEW CUSTOMER PROFILE DETAILS MODAL */}
      {isViewModalOpen && selectedCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={() => setIsViewModalOpen(false)}></div>
          <div className="relative glass-card rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl border border-slate-800 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between p-5 border-b border-slate-800 bg-slate-900/50">
              <h3 className="text-md font-bold text-slate-100 flex items-center space-x-2">
                <Eye className="h-5 w-5 text-indigo-400" />
                <span>Customer Profile Card</span>
              </h3>
              <button onClick={() => setIsViewModalOpen(false)} className="text-slate-400 hover:text-slate-200 transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Top Summary Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-4 border-b border-slate-800">
                <div className="space-y-1.5">
                  <span className="text-[10px] text-indigo-400 font-bold uppercase tracking-wider">Retail shop</span>
                  <h4 className="text-lg font-bold text-slate-100">{selectedCustomer.shop_name}</h4>
                  <p className="text-xs text-slate-400 flex items-center space-x-1">
                    <Users className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                    <span>Owner: {selectedCustomer.name}</span>
                  </p>
                  <p className="text-xs text-slate-400 flex items-center space-x-1">
                    <Phone className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                    <span>Contact: {selectedCustomer.phone_number}</span>
                  </p>
                </div>

                <div className="space-y-1.5 text-xs text-slate-400 md:border-l md:border-slate-800 md:pl-4">
                  <p className="flex items-start space-x-1.5">
                    <MapPin className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" />
                    <span>Address: {selectedCustomer.address}</span>
                  </p>
                  <p className="flex items-center space-x-1.5 mt-2">
                    <FileText className="h-4 w-4 text-slate-500 shrink-0" />
                    <span>GSTIN: <span className="font-mono text-indigo-400 bg-indigo-500/10 px-1.5 py-0.5 rounded text-[10px]">{selectedCustomer.gst_number || 'None'}</span></span>
                  </p>
                  {selectedCustomer.notes && (
                    <p className="text-slate-500 text-[10px] italic mt-2">Note: {selectedCustomer.notes}</p>
                  )}
                </div>
              </div>

              {/* Financial Summary Cards */}
              <div className="grid grid-cols-3 gap-4 pb-4 border-b border-slate-800">
                <div className="bg-slate-900/40 p-3 rounded-xl border border-slate-800/80 text-center">
                  <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Total Purchases</span>
                  <span className="text-md font-bold text-slate-200 mt-1 block">
                    ₹{parseFloat(selectedCustomer.total_purchases || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="bg-slate-900/40 p-3 rounded-xl border border-slate-800/80 text-center">
                  <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Outstanding Due</span>
                  <span className={`text-md font-bold mt-1 block ${parseFloat(selectedCustomer.outstanding_balance || 0) > 0 ? "text-rose-400" : "text-emerald-400"}`}>
                    ₹{parseFloat(selectedCustomer.outstanding_balance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="bg-slate-900/40 p-3 rounded-xl border border-slate-800/80 text-center">
                  <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Pending Bills</span>
                  <span className={`text-md font-bold mt-1 block ${parseFloat(selectedCustomer.outstanding_balance || 0) > 0 ? "text-rose-450" : "text-slate-400"}`}>
                    {selectedCustomer.pending_bills_count || 0}
                  </span>
                </div>
              </div>

              {/* Purchase History log */}
              <div className="space-y-3">
                <h5 className="text-xs font-bold text-slate-200 uppercase tracking-wider flex items-center space-x-2">
                  <ShoppingBag className="h-4 w-4 text-indigo-400" />
                  <span>Purchasing History log</span>
                </h5>

                <div className="max-h-60 overflow-y-auto border border-slate-900 rounded-xl bg-slate-950/40">
                  {loadingHistory ? (
                    <div className="p-8 text-center">
                      <div className="animate-spin rounded-full h-5 w-5 border-t-2 border-b-2 border-indigo-500 mx-auto"></div>
                      <p className="text-slate-500 text-[10px] mt-2">Loading transactions...</p>
                    </div>
                  ) : purchaseHistory.length === 0 ? (
                    <div className="p-8 text-center text-slate-500 text-xs">
                      No purchases logged for this customer.
                    </div>
                  ) : (
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-900 border-b border-slate-800 text-slate-500 text-[9px] font-bold uppercase tracking-wider">
                          <th className="py-3 px-4">Product Name</th>
                          <th className="py-3 px-4 text-center">Quantity</th>
                          <th className="py-3 px-4 text-center">Date</th>
                          <th className="py-3 px-4">Remarks</th>
                          <th className="py-3 px-4 text-center">Invoice</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-900/50 text-xs">
                        {purchaseHistory.map((item) => (
                          <tr key={item.id} className="hover:bg-slate-900/10">
                            <td className="py-3 px-4">
                              <span className="font-semibold text-slate-300 block">{item.product_name}</span>
                              <span className="text-[9px] text-slate-500">{item.product_brand}</span>
                            </td>
                            <td className="py-3 px-4 text-center font-bold text-slate-300">{item.quantity_sold} units</td>
                            <td className="py-3 px-4 text-center text-slate-400">
                              {new Date(item.sale_date).toLocaleDateString()}
                            </td>
                            <td className="py-3 px-4 text-slate-400 italic max-w-[150px] truncate" title={item.remarks}>
                              {item.remarks || '-'}
                            </td>
                            <td className="py-3 px-4 text-center">
                              <button
                                onClick={() => {
                                  setSelectedSaleIdForInvoice(item.id);
                                  setIsInvoiceModalOpen(true);
                                }}
                                className="p-1 rounded bg-slate-900 border border-slate-800 text-slate-400 hover:text-indigo-400 hover:border-indigo-500/30 transition-all cursor-pointer inline-flex items-center"
                                title="View/Print Invoice"
                              >
                                <FileText className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={() => setIsVerifyOpen(true)}
        title="Delete Customer Account"
        message={`Are you sure you want to delete the customer shop "${customerToDelete?.shop_name}"? This action cannot be undone.`}
      />

      {/* Password verification */}
      <VerificationModal
        isOpen={isVerifyOpen}
        onClose={() => setIsVerifyOpen(false)}
        onConfirm={handleDeleteCustomerWithPassword}
        message={`Please verify your administrator password to delete "${customerToDelete?.shop_name}".`}
      />

      {/* Toast Alert overlay */}
      {toast.show && (
        <div className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-2xl border flex items-center space-x-2.5 animate-in slide-in-from-bottom-5 duration-300 ${
          toast.type === 'success' 
            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' 
            : 'bg-red-500/10 text-red-405 border-red-500/20'
        }`}>
          <span>{toast.message}</span>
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
        onPaymentSuccess={handlePaymentSuccess}
      />
    </div>
  );
};

export default CustomerManagement;
