import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axiosInstance from '../utils/axiosInstance';
import ConfirmDialog from '../components/ConfirmDialog';
import VerificationModal from '../components/VerificationModal';
import AutocompleteDropdown from '../components/AutocompleteDropdown';

const BrandAutocomplete = ({ value, onChange, onSelectBrandId, brandList, onBrandCreated, hasError }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState(value || '');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    setSearch(value || '');
  }, [value]);

  const filtered = brandList.filter(b => 
    b.brand_name.toLowerCase().includes(search.toLowerCase())
  );

  const exactMatch = brandList.find(b => 
    b.brand_name.toLowerCase() === search.toLowerCase().trim()
  );

  const handleSelect = (brandObj) => {
    onChange(brandObj.brand_name);
    onSelectBrandId(brandObj.id);
    setSearch(brandObj.brand_name);
    setIsOpen(false);
  };

  const handleCreate = async () => {
    const trimmed = search.trim();
    if (!trimmed) return;
    setCreating(true);
    try {
      const res = await axiosInstance.post('/brands', { brand_name: trimmed });
      if (res.data.success) {
        const newBrandId = res.data.brandId;
        if (onBrandCreated) {
          await onBrandCreated();
        }
        onChange(trimmed);
        onSelectBrandId(newBrandId);
        setSearch(trimmed);
        setIsOpen(false);
      }
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.message || 'Error creating brand.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="relative">
      <input
        type="text"
        required
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          onChange(e.target.value);
          const matched = brandList.find(b => b.brand_name.toLowerCase() === e.target.value.toLowerCase().trim());
          if (matched) {
            onSelectBrandId(matched.id);
          } else {
            onSelectBrandId(null);
          }
        }}
        onFocus={() => setIsOpen(true)}
        onBlur={() => {
          setTimeout(() => setIsOpen(false), 250);
        }}
        placeholder="Search or type brand"
        className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all ${
          hasError ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
        }`}
      />
      
      {isOpen && (
        <div className="absolute z-50 w-full mt-1 bg-slate-900 border border-slate-800 rounded-xl shadow-xl max-h-48 overflow-y-auto scrollbar-thin">
          {filtered.map(b => (
            <div
              key={b.id}
              onClick={() => handleSelect(b)}
              className="px-3 py-2 text-xs text-slate-300 hover:bg-indigo-600 hover:text-white cursor-pointer transition-colors"
            >
              {b.brand_name}
            </div>
          ))}
          
          {search.trim() !== '' && !exactMatch && (
            <div
              onClick={handleCreate}
              className="px-3 py-2 text-xs text-indigo-400 hover:bg-indigo-600 hover:text-white cursor-pointer font-bold border-t border-slate-800 transition-colors"
            >
              {creating ? 'Adding Brand...' : `➕ Add New Brand "${search}"`}
            </div>
          )}
          
          {filtered.length === 0 && search.trim() === '' && (
            <div className="px-3 py-2 text-xs text-slate-500 italic">
              No brands found
            </div>
          )}
        </div>
      )}
    </div>
  );
};
import {
  Package,
  Plus,
  Edit2,
  Trash2,
  Eye,
  Filter,
  AlertCircle,
  HelpCircle,
  TrendingUp,
  X,
  RotateCcw
} from 'lucide-react';

const ProductManagement = () => {
  const [products, setProducts] = useState([]);
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Filters state
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedBrand, setSelectedBrand] = useState('');
  const [filterType, setFilterType] = useState('all'); // low_stock, expiring_soon, expired, all

  // Modal states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);

  // Delete Confirmation state
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [productToDelete, setProductToDelete] = useState(null);
  const [isVerifyOpen, setIsVerifyOpen] = useState(false);
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 4000);
  };

  // Form states
  const defaultForm = {
    name: '',
    brand: '',
    brand_id: '',
    manufacturing_date: '',
    expiry_date: '',
    purchase_price: '',
    selling_price: '',
    current_stock: '0',
    minimum_stock_limit: '10',
    expected_sales_date: ''
  };
  const [formData, setFormData] = useState(defaultForm);
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [formLoading, setFormLoading] = useState(false);
  const [newBrandFormErrors, setNewBrandFormErrors] = useState({ brand_name: '', description: '' });

  const navigate = useNavigate();

  // Add Brand state
  const [brandList, setBrandList] = useState([]);
  const [isAddBrandModalOpen, setIsAddBrandModalOpen] = useState(false);
  const [newBrandForm, setNewBrandForm] = useState({ brand_name: '', description: '' });
  const [brandFormError, setBrandFormError] = useState('');
  const [brandFormLoading, setBrandFormLoading] = useState(false);

  const fetchBrandList = async () => {
    try {
      const res = await axiosInstance.get('/brands');
      if (res.data.success) {
        setBrandList(res.data.brands);
      }
    } catch (err) {
      console.error('Failed to load brands:', err);
    }
  };

  const fetchBrandsAndFilter = async () => {
    await fetchBrandList();
    try {
      const brandsRes = await axiosInstance.get('/products/brands');
      if (brandsRes.data.success) {
        setBrands(brandsRes.data.brands);
      }
    } catch (err) {
      console.error('Failed to load filter brands:', err);
    }
  };

  useEffect(() => {
    fetchBrandsAndFilter();
  }, []);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const params = {};
      if (searchTerm) params.search = searchTerm;
      if (selectedBrand) params.brand = selectedBrand;
      if (filterType !== 'all') params.filterType = filterType;

      const productsRes = await axiosInstance.get('/products', { params });
      if (productsRes.data.success) {
        setProducts(productsRes.data.products);
      }
    } catch (err) {
      setError('Failed to fetch products. Check connection.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, [selectedBrand, filterType]);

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

  // Fetch products when search term changes (debounced/handled by typing check)
  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      fetchProducts();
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

  const validateProductForm = (isEdit = false) => {
    const errors = {};
    const nameRegex = /^[a-zA-Z0-9\s&\-\.]+$/;
    
    // Product Name validation
    const trimmedName = formData.name.trim();
    if (!trimmedName) {
      errors.name = 'Product name is required.';
    } else if (trimmedName.length < 3) {
      errors.name = 'Product name must be at least 3 characters.';
    } else if (trimmedName.length > 100) {
      errors.name = 'Product name cannot exceed 100 characters.';
    } else if (!nameRegex.test(trimmedName)) {
      errors.name = 'Product name can only contain letters, numbers, spaces, &, -, and .';
    } else if (/[<>]/g.test(trimmedName)) {
      errors.name = 'Product name cannot contain HTML tags.';
    }

    // Brand Name validation (if newly entered as text)
    if (!formData.brand_id && formData.brand) {
      const trimmedBrandName = formData.brand.trim();
      if (trimmedBrandName.length < 3) {
        errors.brand = 'Brand name must be at least 3 characters.';
      } else if (trimmedBrandName.length > 100) {
        errors.brand = 'Brand name cannot exceed 100 characters.';
      } else if (!nameRegex.test(trimmedBrandName)) {
        errors.brand = 'Brand name can only contain letters, numbers, spaces, &, -, and .';
      } else if (/[<>]/g.test(trimmedBrandName)) {
        errors.brand = 'Brand name cannot contain HTML tags.';
      }
    } else if (!formData.brand && !formData.brand_id) {
      errors.brand = 'Brand is required.';
    }

    if (!formData.manufacturing_date) {
      errors.manufacturing_date = 'Manufacturing date is required.';
    } else {
      const mfg = new Date(formData.manufacturing_date);
      if (isNaN(mfg.getTime())) {
        errors.manufacturing_date = 'Enter a valid manufacturing date.';
      }
    }

    if (!formData.expiry_date) {
      errors.expiry_date = 'Expiry date is required.';
    } else {
      const exp = new Date(formData.expiry_date);
      if (isNaN(exp.getTime())) {
        errors.expiry_date = 'Enter a valid expiry date.';
      } else if (formData.manufacturing_date && exp <= new Date(formData.manufacturing_date)) {
        errors.expiry_date = 'Expiry date must be after manufacturing date.';
      }
    }

    const pPrice = parseFloat(formData.purchase_price);
    if (formData.purchase_price === undefined || formData.purchase_price === null || String(formData.purchase_price).trim() === '') {
      errors.purchase_price = 'Purchase price is required.';
    } else if (isNaN(pPrice) || pPrice <= 0) {
      errors.purchase_price = 'Purchase price must be greater than zero.';
    }

    const sPrice = parseFloat(formData.selling_price);
    if (formData.selling_price === undefined || formData.selling_price === null || String(formData.selling_price).trim() === '') {
      errors.selling_price = 'Selling price is required.';
    } else if (isNaN(sPrice) || sPrice <= 0) {
      errors.selling_price = 'Selling price must be greater than zero.';
    } else if (pPrice && sPrice < pPrice) {
      errors.selling_price = 'Selling price cannot be less than purchase price.';
    }

    if (!isEdit) {
      if (formData.current_stock === undefined || formData.current_stock === null || String(formData.current_stock).trim() === '') {
        errors.current_stock = 'Current stock is required.';
      } else {
        const cStock = Number(formData.current_stock);
        if (!Number.isInteger(cStock)) {
          errors.current_stock = 'Current stock must be a whole number.';
        } else if (cStock < 0) {
          errors.current_stock = 'Current stock cannot be negative.';
        }
      }
    }

    if (formData.minimum_stock_limit === undefined || formData.minimum_stock_limit === null || String(formData.minimum_stock_limit).trim() === '') {
      errors.minimum_stock_limit = 'Minimum stock limit is required.';
    } else {
      const minStock = Number(formData.minimum_stock_limit);
      if (!Number.isInteger(minStock)) {
        errors.minimum_stock_limit = 'Minimum stock limit must be a whole number.';
      } else if (minStock < 0) {
        errors.minimum_stock_limit = 'Minimum stock limit cannot be negative.';
      }
    }

    if (!formData.expected_sales_date) {
      errors.expected_sales_date = 'Expected sales date is required.';
    } else {
      const expSales = new Date(formData.expected_sales_date);
      if (isNaN(expSales.getTime())) {
        errors.expected_sales_date = 'Enter a valid expected sales date.';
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

  const handleCreateProduct = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!validateProductForm(false)) return;
    setFormLoading(true);

    try {
      const response = await axiosInstance.post('/products', {
        ...formData,
        name: formData.name.trim(),
        brand: formData.brand ? formData.brand.trim() : ''
      });
      if (response.data.success) {
        setIsAddModalOpen(false);
        setFormData(defaultForm);
        fetchProducts();
        showToast('Product created successfully.');
      }
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to create product.');
    } finally {
      setFormLoading(false);
    }
  };

  const handleOpenEdit = (product) => {
    setSelectedProduct(product);
    setFormError('');
    setFieldErrors({});
    setFormData({
      name: product.name,
      brand: product.brand,
      brand_id: product.brand_id || '',
      manufacturing_date: product.manufacturing_date.split('T')[0],
      expiry_date: product.expiry_date.split('T')[0],
      purchase_price: product.purchase_price,
      selling_price: product.selling_price,
      minimum_stock_limit: product.minimum_stock_limit,
      expected_sales_date: product.expected_sales_date.split('T')[0]
    });
    setIsEditModalOpen(true);
  };

  const handleEditProduct = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!validateProductForm(true)) return;
    setFormLoading(true);

    try {
      const response = await axiosInstance.put(`/products/${selectedProduct.id}`, {
        ...formData,
        name: formData.name.trim(),
        brand: formData.brand ? formData.brand.trim() : ''
      });
      if (response.data.success) {
        setIsEditModalOpen(false);
        setSelectedProduct(null);
        setFormData(defaultForm);
        fetchProducts();
        showToast('Product updated successfully.');
      }
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to update product.');
    } finally {
      setFormLoading(false);
    }
  };

  const handleOpenView = (product) => {
    setSelectedProduct(product);
    setIsViewModalOpen(true);
  };

  const triggerDelete = (product) => {
    setProductToDelete(product);
    setIsConfirmOpen(true);
  };

  const handleDeleteProductWithPassword = async (password) => {
    if (!productToDelete) return;
    const response = await axiosInstance.delete(`/products/${productToDelete.id}`, {
      headers: { 'x-admin-password': password }
    });
    if (response.data.success) {
      fetchProducts();
      showToast(`Product "${productToDelete.name}" deleted successfully.`);
      setProductToDelete(null);
    }
  };

  const handleCreateBrandFromModal = async (e) => {
    e.preventDefault();
    setBrandFormError('');
    setBrandFormLoading(true);

    const name = newBrandForm.brand_name.trim();
    if (!name) {
      setBrandFormError('Brand name is required.');
      setBrandFormLoading(false);
      return;
    }

    try {
      const res = await axiosInstance.post('/brands', {
        brand_name: name,
        description: newBrandForm.description
      });
      if (res.data.success) {
        setIsAddBrandModalOpen(false);
        setNewBrandForm({ brand_name: '', description: '' });
        showToast(`Brand "${name}" created successfully.`);
        await fetchBrandsAndFilter();
      }
    } catch (err) {
      setBrandFormError(err.response?.data?.message || 'Failed to create brand.');
    } finally {
      setBrandFormLoading(false);
    }
  };

  const getStockBadgeColor = (status) => {
    switch (status) {
      case 'in_stock':
        return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25';
      case 'low_stock':
        return 'bg-amber-500/10 text-amber-400 border-amber-500/25';
      case 'out_of_stock':
        return 'bg-red-500/10 text-red-400 border-red-500/25';
      default:
        return 'bg-slate-500/10 text-slate-400 border-slate-500/25';
    }
  };

  const getExpiryBadgeColor = (status) => {
    switch (status) {
      case 'safe':
        return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25';
      case 'expiring_soon':
        return 'bg-amber-500/10 text-amber-400 border-amber-500/25';
      case 'expired':
        return 'bg-red-500/10 text-red-400 border-red-500/25';
      default:
        return 'bg-slate-500/10 text-slate-400 border-slate-500/25';
    }
  };

  const resetFilters = () => {
    setSelectedBrand('');
    setFilterType('all');
    setSearchTerm('');
  };

  return (
    <div className="flex-1 p-6 space-y-6 overflow-y-auto">
      
      {/* Header controls */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-100">Product Catalog</h2>
          <p className="text-slate-400 text-xs mt-1">Manage wholesale inventory list and sales pacing indicators.</p>
        </div>
        <div className="flex items-center space-x-3 self-start md:self-auto">
          <button
            onClick={() => {
              setNewBrandForm({ brand_name: '', description: '' });
              setBrandFormError('');
              setIsAddBrandModalOpen(true);
            }}
            className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold px-4 py-3 rounded-xl flex items-center space-x-2 border border-slate-750 shadow-md cursor-pointer"
          >
            <span>New Brand</span>
          </button>
          <button
            onClick={() => {
              setFormData(defaultForm);
              setFormError('');
              setFieldErrors({});
              setIsAddModalOpen(true);
            }}
            className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold px-4 py-3 rounded-xl flex items-center space-x-2 shadow-lg shadow-indigo-600/25 cursor-pointer"
          >
            <Plus className="h-4.5 w-4.5" />
            <span>Add New Product</span>
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="glass-card rounded-2xl border border-slate-800 p-4 flex flex-wrap items-center gap-4">
        <div className="flex items-center space-x-2 text-xs font-semibold text-slate-400 shrink-0">
          <Filter className="h-4 w-4 text-indigo-400" />
          <span>Filter By:</span>
        </div>

        <div className="w-44 text-left">
          <AutocompleteDropdown
            options={brands.map(b => ({ id: b, name: b }))}
            value={selectedBrand}
            onChange={(val) => setSelectedBrand(val)}
            labelKey="name"
            valueKey="id"
            placeholder="All Brands"
          />
        </div>

        <div className="w-44 text-left">
          <AutocompleteDropdown
            options={[
              { id: 'all', name: 'All Stocks' },
              { id: 'low_stock', name: 'Low Stock (≤ Limit)' },
              { id: 'expiring_soon', name: 'Expiring (30 Days)' },
              { id: 'expired', name: 'Expired Stocks' }
            ]}
            value={filterType}
            onChange={(val) => setFilterType(val)}
            labelKey="name"
            valueKey="id"
            placeholder="All Stocks"
          />
        </div>

        {(selectedBrand || filterType !== 'all' || searchTerm) && (
          <button
            onClick={resetFilters}
            className="text-slate-400 hover:text-slate-200 text-xs font-semibold flex items-center space-x-1.5 px-3 py-2 bg-slate-900 hover:bg-slate-850 rounded-xl transition-all cursor-pointer border border-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
        )}
      </div>

      {/* Products list table */}
      <div className="glass-card rounded-2xl border border-slate-800 overflow-hidden">
        {loading ? (
          <div className="p-12 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-indigo-500 mx-auto"></div>
            <p className="text-slate-500 text-xs mt-3">Loading catalog...</p>
          </div>
        ) : products.length === 0 ? (
          <div className="p-12 text-center">
            <Package className="h-12 w-12 text-slate-700 mx-auto mb-4 opacity-50" />
            <h4 className="text-slate-300 text-sm font-semibold">No Products Found</h4>
            <p className="text-slate-500 text-xs mt-1">Try resetting the filters or add a new product to list.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-900/50 border-b border-slate-800 text-slate-400 text-[10px] font-bold uppercase tracking-wider">
                  <th className="py-4 px-6">Product Details</th>
                  <th className="py-4 px-4">Brand</th>
                  <th className="py-4 px-4">Expiry Status</th>
                  <th className="py-4 px-4 text-right">Prices (Buy / Sell)</th>
                  <th className="py-4 px-4 text-center">Available Stock</th>
                  <th className="py-4 px-4 text-center">Pacing Daily Target</th>
                  <th className="py-4 px-6 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {products.map((prod) => (
                  <tr key={prod.id} className="hover:bg-slate-900/20 transition-colors">
                    <td className="py-4 px-6">
                      <span className="font-semibold text-sm text-slate-200 block">{prod.name}</span>
                      <span className="text-[10px] text-slate-500">ID: PROD-{prod.id}</span>
                    </td>
                    <td className="py-4 px-4 text-slate-300 text-xs">{prod.brand}</td>
                    <td className="py-4 px-4">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${getExpiryBadgeColor(prod.expiryStatus)}`}>
                        {prod.expiryStatus.replace(/_/g, ' ')}
                      </span>
                      <span className="text-[10px] text-slate-500 block mt-1">
                        {prod.remainingDaysExp < 0 ? 'Passed' : `${prod.remainingDaysExp} days left`}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-right">
                      <span className="text-xs text-slate-400 block">₹{prod.purchase_price}</span>
                      <span className="text-xs text-emerald-400 font-semibold block">₹{prod.selling_price}</span>
                    </td>
                    <td className="py-4 px-4 text-center">
                      <span className={`text-xs font-bold px-2.5 py-1 rounded-xl border ${getStockBadgeColor(prod.stockStatus)}`}>
                        {prod.current_stock}
                      </span>
                      <span className="text-[10px] text-slate-500 block mt-1">Min limit: {prod.minimum_stock_limit}</span>
                    </td>
                    <td className="py-4 px-4 text-center">
                      {prod.dailySalesTarget > 0 ? (
                        <div className="inline-flex flex-col items-center">
                          <span className="text-xs text-indigo-400 font-bold flex items-center space-x-1">
                            <TrendingUp className="h-3 w-3" />
                            <span>{prod.dailySalesTarget}</span>
                          </span>
                          <span className="text-[9px] text-slate-500">units / day</span>
                        </div>
                      ) : prod.remainingDaysSales <= 0 && prod.current_stock > 0 ? (
                        <span className="text-[10px] text-red-400 font-semibold flex items-center space-x-1 justify-center bg-red-500/10 px-2 py-0.5 rounded border border-red-500/20">
                          <AlertCircle className="h-3.5 w-3.5" />
                          <span>Target Overdue</span>
                        </span>
                      ) : (
                        <span className="text-slate-600 text-xs">-</span>
                      )}
                    </td>
                    <td className="py-4 px-6 text-center">
                      <div className="flex items-center justify-center space-x-2">
                        <button
                          onClick={() => handleOpenView(prod)}
                          className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-indigo-400 hover:border-indigo-500/30 transition-all cursor-pointer"
                          title="View Pacing Detail"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleOpenEdit(prod)}
                          className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-amber-400 hover:border-amber-500/30 transition-all cursor-pointer"
                          title="Edit Details"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => triggerDelete(prod)}
                          className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-red-400 hover:border-red-500/30 transition-all cursor-pointer"
                          title="Delete Product"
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

      {/* ADD PRODUCT MODAL */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={() => setIsAddModalOpen(false)}></div>
          <div className="relative glass-card rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl border border-slate-800 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between p-5 border-b border-slate-800 bg-slate-900/50">
              <h3 className="text-md font-bold text-slate-100 flex items-center space-x-2">
                <Package className="h-5 w-5 text-indigo-400" />
                <span>Add Product Record</span>
              </h3>
              <button onClick={() => setIsAddModalOpen(false)} className="text-slate-400 hover:text-slate-200 transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateProduct}>
              <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
                {formError && (
                  <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-xl flex items-start space-x-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400">Product Name</label>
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
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400">Brand</label>
                    <BrandAutocomplete
                      value={formData.brand}
                      onChange={(val) => {
                        setFormData(prev => ({ ...prev, brand: val }));
                        setFieldErrors(prev => ({ ...prev, brand: '' }));
                      }}
                      onSelectBrandId={(id) => {
                        setFormData(prev => ({ ...prev, brand_id: id }));
                        setFieldErrors(prev => ({ ...prev, brand: '' }));
                      }}
                      brandList={brandList}
                      onBrandCreated={fetchBrandsAndFilter}
                      hasError={!!fieldErrors.brand}
                    />
                    {fieldErrors.brand && (
                      <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.brand}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400">Manufacturing Date</label>
                    <input
                      type="date"
                      name="manufacturing_date"
                      required
                      value={formData.manufacturing_date}
                      onChange={handleInputChange}
                      className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all ${
                        fieldErrors.manufacturing_date ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                      }`}
                    />
                    {fieldErrors.manufacturing_date && (
                      <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.manufacturing_date}</p>
                    )}
                  </div>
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
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400">Purchase Price (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      name="purchase_price"
                      required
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
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400">Selling Price (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      name="selling_price"
                      required
                      value={formData.selling_price}
                      onChange={handleInputChange}
                      className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all ${
                        fieldErrors.selling_price ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                      }`}
                    />
                    {fieldErrors.selling_price && (
                      <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.selling_price}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400">Initial Stock</label>
                    <input
                      type="number"
                      name="current_stock"
                      required
                      value={formData.current_stock}
                      onChange={handleInputChange}
                      className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all ${
                        fieldErrors.current_stock ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                      }`}
                    />
                    {fieldErrors.current_stock && (
                      <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.current_stock}</p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400">Minimum Stock Limit</label>
                    <input
                      type="number"
                      name="minimum_stock_limit"
                      required
                      value={formData.minimum_stock_limit}
                      onChange={handleInputChange}
                      className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all ${
                        fieldErrors.minimum_stock_limit ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                      }`}
                    />
                    {fieldErrors.minimum_stock_limit && (
                      <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.minimum_stock_limit}</p>
                    )}
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-400 flex items-center space-x-1.5">
                    <span>Expected Sales Completion Date</span>
                    <HelpCircle className="h-3 w-3 text-slate-500 cursor-help" title="The target date by which you estimate all stock should ideally be sold." />
                  </label>
                  <input
                    type="date"
                    name="expected_sales_date"
                    required
                    value={formData.expected_sales_date}
                    onChange={handleInputChange}
                    className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all ${
                      fieldErrors.expected_sales_date ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                    }`}
                  />
                  {fieldErrors.expected_sales_date && (
                    <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.expected_sales_date}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end space-x-3 p-5 border-t border-slate-800 bg-slate-900/50">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 bg-slate-850 hover:bg-slate-800 text-slate-300 text-xs font-semibold rounded-lg transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formLoading}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg shadow-lg shadow-indigo-600/20 transition-all cursor-pointer disabled:opacity-50"
                >
                  {formLoading ? 'Saving...' : 'Add Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT PRODUCT MODAL */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={() => setIsEditModalOpen(false)}></div>
          <div className="relative glass-card rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl border border-slate-800 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between p-5 border-b border-slate-800 bg-slate-900/50">
              <h3 className="text-md font-bold text-slate-100 flex items-center space-x-2">
                <Edit2 className="h-5 w-5 text-indigo-400" />
                <span>Edit Product Details</span>
              </h3>
              <button onClick={() => setIsEditModalOpen(false)} className="text-slate-400 hover:text-slate-200 transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleEditProduct}>
              <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
                {formError && (
                  <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-xl flex items-start space-x-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400">Product Name</label>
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
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400">Brand</label>
                    <BrandAutocomplete
                      value={formData.brand}
                      onChange={(val) => {
                        setFormData(prev => ({ ...prev, brand: val }));
                        setFieldErrors(prev => ({ ...prev, brand: '' }));
                      }}
                      onSelectBrandId={(id) => {
                        setFormData(prev => ({ ...prev, brand_id: id }));
                        setFieldErrors(prev => ({ ...prev, brand: '' }));
                      }}
                      brandList={brandList}
                      onBrandCreated={fetchBrandsAndFilter}
                      hasError={!!fieldErrors.brand}
                    />
                    {fieldErrors.brand && (
                      <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.brand}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400">Manufacturing Date</label>
                    <input
                      type="date"
                      name="manufacturing_date"
                      required
                      value={formData.manufacturing_date}
                      onChange={handleInputChange}
                      className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all ${
                        fieldErrors.manufacturing_date ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                      }`}
                    />
                    {fieldErrors.manufacturing_date && (
                      <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.manufacturing_date}</p>
                    )}
                  </div>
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
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400">Purchase Price (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      name="purchase_price"
                      required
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
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400">Selling Price (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      name="selling_price"
                      required
                      value={formData.selling_price}
                      onChange={handleInputChange}
                      className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all ${
                        fieldErrors.selling_price ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                      }`}
                    />
                    {fieldErrors.selling_price && (
                      <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.selling_price}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1 col-span-2">
                    <label className="text-[11px] font-semibold text-slate-400">Minimum Stock Limit</label>
                    <input
                      type="number"
                      name="minimum_stock_limit"
                      required
                      value={formData.minimum_stock_limit}
                      onChange={handleInputChange}
                      className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all ${
                        fieldErrors.minimum_stock_limit ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                      }`}
                    />
                    {fieldErrors.minimum_stock_limit && (
                      <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.minimum_stock_limit}</p>
                    )}
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-400">Expected Sales Completion Date</label>
                  <input
                    type="date"
                    name="expected_sales_date"
                    required
                    value={formData.expected_sales_date}
                    onChange={handleInputChange}
                    className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all ${
                      fieldErrors.expected_sales_date ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                    }`}
                  />
                  {fieldErrors.expected_sales_date && (
                    <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.expected_sales_date}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end space-x-3 p-5 border-t border-slate-800 bg-slate-900/50">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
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

      {/* VIEW PACING DETAIL MODAL */}
      {isViewModalOpen && selectedProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={() => setIsViewModalOpen(false)}></div>
          <div className="relative glass-card rounded-2xl w-full max-w-md overflow-hidden shadow-2xl border border-slate-800 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between p-5 border-b border-slate-800 bg-slate-900/50">
              <h3 className="text-md font-bold text-slate-100 flex items-center space-x-2">
                <TrendingUp className="h-5 w-5 text-indigo-400" />
                <span>Sales Pacing & Target</span>
              </h3>
              <button onClick={() => setIsViewModalOpen(false)} className="text-slate-400 hover:text-slate-200 transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              <div>
                <span className="text-[10px] text-indigo-400 font-bold uppercase tracking-wider">{selectedProduct.brand}</span>
                <h4 className="text-lg font-bold text-slate-100">{selectedProduct.name}</h4>
              </div>

              {/* Targets Summary Box */}
              <div className="p-4 bg-slate-900/60 border border-slate-800/80 rounded-2xl space-y-4">
                <div className="grid grid-cols-2 gap-4 text-center">
                  <div>
                    <span className="text-[10px] text-slate-500 uppercase font-semibold">Remaining Stock</span>
                    <span className="text-xl font-extrabold text-slate-200 block mt-0.5">{selectedProduct.current_stock}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 uppercase font-semibold">Remaining Days</span>
                    <span className={`text-xl font-extrabold block mt-0.5 ${selectedProduct.remainingDaysSales <= 0 ? 'text-red-400' : 'text-slate-200'}`}>
                      {selectedProduct.remainingDaysSales <= 0 ? '0 (Overdue)' : selectedProduct.remainingDaysSales}
                    </span>
                  </div>
                </div>

                <div className="border-t border-slate-800/85 pt-3">
                  {selectedProduct.remainingDaysSales <= 0 && selectedProduct.current_stock > 0 ? (
                    <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-xl flex items-start space-x-2 font-medium">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>Warning: The expected sales completion date has been reached, but {selectedProduct.current_stock} units of stock are still remaining!</span>
                    </div>
                  ) : selectedProduct.current_stock <= 0 ? (
                    <div className="text-center text-xs text-slate-500 py-1">
                      No stock remaining to pace.
                    </div>
                  ) : (
                    <div className="p-3.5 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-xs rounded-xl text-center leading-relaxed">
                      "You should sell approximately <span className="font-bold text-slate-100 text-sm mx-1">{selectedProduct.dailySalesTarget}</span> units per day to sell all stock before the expected sales completion date."
                    </div>
                  )}
                </div>
              </div>

              {/* Extra Meta data */}
              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between border-b border-slate-900 pb-1.5">
                  <span className="text-slate-500">Manufacturing Date:</span>
                  <span className="text-slate-300">{new Date(selectedProduct.manufacturing_date).toLocaleDateString()}</span>
                </div>
                <div className="flex justify-between border-b border-slate-900 pb-1.5">
                  <span className="text-slate-500">Expiry Date:</span>
                  <span className="text-slate-300">{new Date(selectedProduct.expiry_date).toLocaleDateString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Expected Sales Date:</span>
                  <span className="text-indigo-400 font-medium">{new Date(selectedProduct.expected_sales_date).toLocaleDateString()}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirmation */}
      <ConfirmDialog
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={() => setIsVerifyOpen(true)}
        title="Delete Product"
        message={`Are you sure you want to delete the product "${productToDelete?.name}"? All related stock replenish records will be deleted as well.`}
      />

      {/* Password verification */}
      <VerificationModal
        isOpen={isVerifyOpen}
        onClose={() => setIsVerifyOpen(false)}
        onConfirm={handleDeleteProductWithPassword}
        message={`Please verify your administrator password to delete "${productToDelete?.name}".`}
      />

      {/* ADD BRAND MODAL */}
      {isAddBrandModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={() => setIsAddBrandModalOpen(false)}></div>
          <div className="relative glass-card rounded-2xl w-full max-w-md overflow-hidden shadow-2xl border border-slate-800 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between p-5 border-b border-slate-800 bg-slate-900/50">
              <h3 className="text-md font-bold text-slate-100 flex items-center space-x-2">
                <Plus className="h-5 w-5 text-indigo-400" />
                <span>Add New Brand</span>
              </h3>
              <button onClick={() => setIsAddBrandModalOpen(false)} className="text-slate-400 hover:text-slate-200 transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateBrandFromModal}>
              <div className="p-6 space-y-4">
                {brandFormError && (
                  <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-xl flex items-start space-x-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{brandFormError}</span>
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-400">Brand Name *</label>
                  <input
                    type="text"
                    name="brand_name"
                    required
                    value={newBrandForm.brand_name}
                    onChange={(e) => {
                      setNewBrandForm(prev => ({ ...prev, brand_name: e.target.value }));
                      if (e.target.value.trim().length >= 3 && e.target.value.trim().length <= 50) {
                        setNewBrandFormErrors(prev => ({ ...prev, brand_name: '' }));
                      }
                    }}
                    className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all ${
                      newBrandFormErrors.brand_name ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                    }`}
                    placeholder="e.g. Britannia"
                  />
                  {newBrandFormErrors.brand_name && (
                    <p className="text-red-500 text-[10px] mt-1 pl-1">{newBrandFormErrors.brand_name}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-400">Description (Optional)</label>
                  <textarea
                    name="description"
                    value={newBrandForm.description}
                    onChange={(e) => {
                      setNewBrandForm(prev => ({ ...prev, description: e.target.value }));
                      if (!e.target.value || e.target.value.trim().length <= 500) {
                        setNewBrandFormErrors(prev => ({ ...prev, description: '' }));
                      }
                    }}
                    rows={3}
                    className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all resize-none ${
                      newBrandFormErrors.description ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                    }`}
                    placeholder="Short description of the brand..."
                  />
                  {newBrandFormErrors.description && (
                    <p className="text-red-500 text-[10px] mt-1 pl-1">{newBrandFormErrors.description}</p>
                  )}
                </div>

                <div className="pt-2 flex justify-start">
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddBrandModalOpen(false);
                      navigate('/brands');
                    }}
                    className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold underline cursor-pointer flex items-center space-x-1"
                  >
                    <span>Manage all brands &rarr;</span>
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end space-x-3 p-5 border-t border-slate-800 bg-slate-900/50">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddBrandModalOpen(false);
                    setNewBrandForm({ brand_name: '', description: '' });
                    setNewBrandFormErrors({ brand_name: '', description: '' });
                  }}
                  className="px-4 py-2 bg-slate-850 hover:bg-slate-800 text-slate-300 text-xs font-semibold rounded-lg transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={brandFormLoading}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg shadow-lg shadow-indigo-600/20 transition-all cursor-pointer disabled:opacity-50"
                >
                  {brandFormLoading ? 'Saving...' : 'Save Brand'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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
    </div>
  );
};

export default ProductManagement;
