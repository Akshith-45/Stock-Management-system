import React, { useState, useEffect } from 'react';
import axiosInstance from '../utils/axiosInstance';
import AutocompleteDropdown from '../components/AutocompleteDropdown';
import {
  History,
  Plus,
  AlertCircle,
  Package,
  Calendar,
  Layers,
  ArrowUpRight,
  TrendingUp,
  X
} from 'lucide-react';

const InventoryManagement = () => {
  const [history, setHistory] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Modal & Form States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const defaultForm = {
    product_id: '',
    quantity_added: '',
    purchase_price: '',
    expiry_date: '',
    date_added: new Date().toISOString().split('T')[0]
  };
  const [formData, setFormData] = useState(defaultForm);
  const [formError, setFormError] = useState('');
  const [formLoading, setFormLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  const fetchHistoryAndProducts = async () => {
    try {
      setLoading(true);
      const historyRes = await axiosInstance.get('/inventory');
      if (historyRes.data.success) {
        setHistory(historyRes.data.history);
      }

      // Fetch active products via dropdown endpoint
      const productsRes = await axiosInstance.get('/products/dropdown');
      if (productsRes.data.success) {
        setProducts(productsRes.data.products);
      }
    } catch (err) {
      console.error(err);
      setError('Could not load inventory logs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistoryAndProducts();
  }, []);

  const handleProductChange = (productId, selectedProductObj) => {
    if (!productId) {
      setFormData(defaultForm);
      setFieldErrors({});
      return;
    }
    if (selectedProductObj) {
      setFormData({
        ...formData,
        product_id: productId,
        purchase_price: selectedProductObj.purchase_price,
        expiry_date: selectedProductObj.expiry_date ? selectedProductObj.expiry_date.split('T')[0] : ''
      });
      setFieldErrors(prev => ({
        ...prev,
        product_id: '',
        purchase_price: '',
        expiry_date: ''
      }));
    }
  };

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

  const validateReplenishForm = () => {
    const errors = {};
    if (!formData.product_id) {
      errors.product_id = 'Please select a product.';
    }

    if (formData.quantity_added === undefined || formData.quantity_added === null || String(formData.quantity_added).trim() === '') {
      errors.quantity_added = 'Quantity added is required.';
    } else {
      const qty = Number(formData.quantity_added);
      if (!Number.isInteger(qty)) {
        errors.quantity_added = 'Quantity added must be a whole number.';
      } else if (qty <= 0) {
        errors.quantity_added = 'Quantity added must be greater than zero.';
      }
    }

    if (formData.purchase_price === undefined || formData.purchase_price === null || String(formData.purchase_price).trim() === '') {
      errors.purchase_price = 'Purchase price is required.';
    } else {
      const pPrice = parseFloat(formData.purchase_price);
      if (isNaN(pPrice) || pPrice <= 0) {
        errors.purchase_price = 'Purchase price must be greater than zero.';
      }
    }

    if (!formData.expiry_date) {
      errors.expiry_date = 'Expiry date is required.';
    } else {
      const exp = new Date(formData.expiry_date);
      if (isNaN(exp.getTime())) {
        errors.expiry_date = 'Enter a valid expiry date.';
      }
    }

    if (!formData.date_added) {
      errors.date_added = 'Date added is required.';
    } else {
      const dAdded = new Date(formData.date_added);
      if (isNaN(dAdded.getTime())) {
        errors.date_added = 'Enter a valid date added.';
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

  const handleSubmitReplenish = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!validateReplenishForm()) return;
    setFormLoading(true);

    try {
      const response = await axiosInstance.post('/inventory', formData);
      if (response.data.success) {
        setIsModalOpen(false);
        setFormData(defaultForm);
        fetchHistoryAndProducts();
      }
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to replenish stock.');
    } finally {
      setFormLoading(false);
    }
  };

  return (
    <div className="flex-1 p-6 space-y-6 overflow-y-auto">
      
      {/* Header controls */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-100">Stock Replenishment</h2>
          <p className="text-slate-400 text-xs mt-1">Replenish product levels and view chronological log details.</p>
        </div>
        <button
          onClick={() => {
            setFormData(defaultForm);
            setFormError('');
            setFieldErrors({});
            setIsModalOpen(true);
          }}
          className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold px-4 py-3 rounded-xl flex items-center space-x-2 shadow-lg shadow-indigo-600/25 cursor-pointer self-start md:self-auto"
        >
          <Plus className="h-4.5 w-4.5" />
          <span>Replenish Stock</span>
        </button>
      </div>

      {/* Main Content Pane */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Side: Summary Card */}
        <div className="space-y-6">
          <div className="glass-card rounded-2xl border border-slate-800 p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wider">Replenishment Overview</h3>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 bg-slate-900/60 border border-slate-800 rounded-xl text-center">
                <span className="text-[10px] text-slate-500 font-semibold block">Total Log Entries</span>
                <span className="text-2xl font-extrabold text-slate-100 block mt-1">{history.length}</span>
              </div>
              <div className="p-4 bg-slate-900/60 border border-slate-800 rounded-xl text-center">
                <span className="text-[10px] text-slate-500 font-semibold block">Total Items Logged</span>
                <span className="text-2xl font-extrabold text-indigo-400 block mt-1">
                  {history.reduce((acc, curr) => acc + curr.quantity_added, 0)}
                </span>
              </div>
            </div>

            <div className="p-4 bg-indigo-500/5 border border-indigo-500/10 rounded-xl flex items-start space-x-3 text-xs leading-relaxed text-indigo-400">
              <ArrowUpRight className="h-5 w-5 shrink-0" />
              <span>
                Adding stock automatically increases a product's current stock level and sets the current purchase price and expiry date.
              </span>
            </div>
          </div>
        </div>

        {/* Right Side: Timeline History log */}
        <div className="lg:col-span-2 glass-card rounded-2xl border border-slate-800 p-6 flex flex-col min-h-[500px]">
          <div className="flex items-center justify-between pb-4 border-b border-slate-800">
            <h3 className="text-md font-bold text-slate-100 flex items-center space-x-2">
              <History className="h-4.5 w-4.5 text-indigo-400" />
              <span>Inventory Timeline</span>
            </h3>
          </div>

          <div className="flex-1 mt-6 relative overflow-y-auto pr-2 max-h-[60vh]">
            {loading ? (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-indigo-500"></div>
              </div>
            ) : history.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-12">
                <History className="h-10 w-10 text-slate-700 mb-2 opacity-50" />
                <p className="text-slate-500 text-xs">No stock history found</p>
              </div>
            ) : (
              <div className="relative border-l-2 border-slate-800 ml-3 space-y-8 pb-4">
                {history.map((log) => (
                  <div key={log.id} className="relative pl-6 animate-in fade-in slide-in-from-left-2 duration-200">
                    {/* Timeline node dot */}
                    <div className="absolute -left-1.5 top-1.5 h-3 w-3 rounded-full bg-indigo-500 ring-4 ring-slate-950"></div>
                    
                    <div className="glass-card rounded-xl p-4 border border-slate-800/80 space-y-2 hover:border-slate-700 transition-colors">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div>
                          <span className="text-[10px] text-indigo-400 font-bold uppercase tracking-wider">{log.product_brand}</span>
                          <h4 className="text-sm font-bold text-slate-200">{log.product_name}</h4>
                        </div>
                        <span className="text-[10px] bg-slate-900 border border-slate-800 text-slate-400 px-2 py-1 rounded-lg flex items-center space-x-1.5">
                          <Calendar className="h-3 w-3" />
                          <span>{new Date(log.date_added).toLocaleDateString()}</span>
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-3 border-t border-slate-900 pt-2.5 text-xs">
                        <div>
                          <span className="text-slate-500 block">Quantity Added</span>
                          <span className="font-bold text-emerald-400 text-sm">+{log.quantity_added} units</span>
                        </div>
                        <div>
                          <span className="text-slate-500 block">Purchase Cost</span>
                          <span className="font-semibold text-slate-300">₹{log.purchase_price} / unit</span>
                        </div>
                        <div>
                          <span className="text-slate-500 block">Stock Expiry</span>
                          <span className="font-semibold text-slate-300">{new Date(log.expiry_date).toLocaleDateString()}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

      </div>

      {/* REPLENISH STOCK MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={() => setIsModalOpen(false)}></div>
          <div className="relative glass-card rounded-2xl w-full max-w-md overflow-hidden shadow-2xl border border-slate-800 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between p-5 border-b border-slate-800 bg-slate-900/50">
              <h3 className="text-md font-bold text-slate-100 flex items-center space-x-2">
                <Layers className="h-5 w-5 text-indigo-400" />
                <span>Replenish Stock</span>
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-200 transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitReplenish}>
              <div className="p-6 space-y-4">
                {formError && (
                  <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-xl flex items-start space-x-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="space-y-1 text-left">
                  <label className="text-[11px] font-semibold text-slate-400">Select Product</label>
                  <AutocompleteDropdown
                    options={products.map(p => ({
                      ...p,
                      displayName: `${p.name} (${p.brand}) - Stock: ${p.current_stock}`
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

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400">Quantity Added</label>
                    <input
                      type="number"
                      name="quantity_added"
                      required
                      placeholder="e.g. 50"
                      value={formData.quantity_added}
                      onChange={handleInputChange}
                      className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all ${
                        fieldErrors.quantity_added ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                      }`}
                    />
                    {fieldErrors.quantity_added && (
                      <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.quantity_added}</p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400">Purchase Price (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      name="purchase_price"
                      required
                      placeholder="Cost / unit"
                      value={formData.purchase_price}
                      onChange={handleInputChange}
                      className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all ${
                        fieldErrors.purchase_price ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                      }`}
                    />
                    {fieldErrors.purchase_price && (
                      <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.purchase_price}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400">Expiry Date</label>
                    <input
                      type="date"
                      name="expiry_date"
                      required
                      value={formData.expiry_date}
                      onChange={handleInputChange}
                      className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all ${
                        fieldErrors.expiry_date ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                      }`}
                    />
                    {fieldErrors.expiry_date && (
                      <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.expiry_date}</p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400">Date Added</label>
                    <input
                      type="date"
                      name="date_added"
                      required
                      value={formData.date_added}
                      onChange={handleInputChange}
                      className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all ${
                        fieldErrors.date_added ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                      }`}
                    />
                    {fieldErrors.date_added && (
                      <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.date_added}</p>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end space-x-3 p-5 border-t border-slate-800 bg-slate-900/50">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 bg-slate-850 hover:bg-slate-800 text-slate-300 text-xs font-semibold rounded-lg transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formLoading}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg shadow-lg shadow-indigo-600/20 transition-all cursor-pointer disabled:opacity-50"
                >
                  {formLoading ? 'Saving...' : 'Add Stock'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default InventoryManagement;
