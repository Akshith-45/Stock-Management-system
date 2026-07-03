import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axiosInstance from '../utils/axiosInstance';
import ConfirmDialog from '../components/ConfirmDialog';
import VerificationModal from '../components/VerificationModal';
import AutocompleteDropdown from '../components/AutocompleteDropdown';
import {
  Tag,
  Plus,
  Edit2,
  Trash2,
  AlertCircle,
  TrendingUp,
  Award,
  Layers,
  Search,
  ArrowRightLeft,
  X
} from 'lucide-react';

const BrandManagement = () => {
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  
  // Modals state
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedBrand, setSelectedBrand] = useState(null);
  
  // Migration dialog state
  const [isMigrationDialogOpen, setIsMigrationDialogOpen] = useState(false);
  const [destinationBrandId, setDestinationBrandId] = useState('');
  
  // Deletion stages
  const [isConfirmDeleteOpen, setIsConfirmDeleteOpen] = useState(false);
  const [brandToDelete, setBrandToDelete] = useState(null);
  const [isVerifyOpen, setIsVerifyOpen] = useState(false);
  const [verifyMessage, setVerifyMessage] = useState('');
  const [verifyCallback, setVerifyCallback] = useState(null);

  // Form states for editing
  const [editForm, setEditForm] = useState({ brand_name: '', description: '' });
  const [editError, setEditError] = useState('');
  const [editLoading, setEditLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({ brand_name: '', description: '' });

  // Toast state
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  const navigate = useNavigate();

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 4000);
  };

  const fetchBrands = async () => {
    try {
      setLoading(true);
      const url = searchTerm ? `/brands/search?q=${encodeURIComponent(searchTerm)}` : '/brands';
      const res = await axiosInstance.get(url);
      if (res.data.success) {
        setBrands(res.data.brands);
      }
    } catch (err) {
      console.error(err);
      setError('Failed to fetch brands.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBrands();
  }, [searchTerm]);

  const handleOpenEdit = (brand) => {
    setSelectedBrand(brand);
    setEditForm({
      brand_name: brand.brand_name,
      description: brand.description || ''
    });
    setEditError('');
    setIsEditModalOpen(true);
  };

  const handleEditNameChange = (e) => {
    const val = e.target.value;
    setEditForm(prev => ({ ...prev, brand_name: val }));
    if (val.trim().length >= 3 && val.trim().length <= 50) {
      setFieldErrors(prev => ({ ...prev, brand_name: '' }));
    }
  };

  const handleEditDescChange = (e) => {
    const val = e.target.value;
    setEditForm(prev => ({ ...prev, description: val }));
    if (!val || val.trim().length <= 500) {
      setFieldErrors(prev => ({ ...prev, description: '' }));
    }
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setEditError('');
    setFieldErrors({ brand_name: '', description: '' });
    setEditLoading(true);

    const name = editForm.brand_name.trim();
    const errors = {};
    const nameRegex = /^[a-zA-Z0-9\s&\-\.]+$/;

    if (!name) {
      errors.brand_name = 'Brand name is required.';
    } else if (name.length < 3) {
      errors.brand_name = 'Brand name must be at least 3 characters.';
    } else if (name.length > 100) {
      errors.brand_name = 'Brand name cannot exceed 100 characters.';
    } else if (!nameRegex.test(name)) {
      errors.brand_name = 'Brand name can only contain letters, numbers, spaces, &, -, and .';
    } else if (/[<>]/g.test(name)) {
      errors.brand_name = 'Brand name cannot contain HTML tags.';
    }

    if (editForm.description) {
      const descTrimmed = editForm.description.trim();
      if (descTrimmed.length > 500) {
        errors.description = 'Description cannot exceed 500 characters.';
      } else if (/[<>]/g.test(descTrimmed)) {
        errors.description = 'Description cannot contain HTML tags.';
      } else if (/javascript:/i.test(descTrimmed) || /<script/i.test(descTrimmed)) {
        errors.description = 'Description cannot contain scripts.';
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setEditLoading(false);
      const firstKey = Object.keys(errors)[0];
      const inputEl = document.querySelector(`[name="${firstKey}"]`);
      if (inputEl) {
        inputEl.focus();
      }
      return;
    }

    try {
      const res = await axiosInstance.put(`/brands/${selectedBrand.id}`, {
        brand_name: name,
        description: editForm.description ? editForm.description.trim() : ''
      });
      if (res.data.success) {
        setIsEditModalOpen(false);
        showToast(`Brand "${name}" updated successfully.`);
        fetchBrands();
      }
    } catch (err) {
      setEditError(err.response?.data?.message || 'Failed to update brand.');
    } finally {
      setEditLoading(false);
    }
  };

  // Trigger Deletion Flow
  const triggerDeleteBrand = (brand) => {
    setBrandToDelete(brand);
    if (brand.product_count > 0) {
      // Products are assigned! Show Migration/Movement offer dialog first
      setDestinationBrandId('');
      setIsMigrationDialogOpen(true);
    } else {
      // No products, proceed directly to stage 1 confirmation
      setIsConfirmDeleteOpen(true);
    }
  };

  // Delete Direct Callback (with password)
  const handleDeleteDirectWithPassword = async (password) => {
    if (!brandToDelete) return;
    const response = await axiosInstance.delete(`/brands/${brandToDelete.id}`, {
      headers: { 'x-admin-password': password }
    });
    if (response.data.success) {
      showToast(`Brand "${brandToDelete.brand_name}" deleted successfully.`);
      fetchBrands();
      setBrandToDelete(null);
    }
  };

  // Delete Migrated Callback (with password)
  const handleDeleteMigratedWithPassword = async (password) => {
    if (!brandToDelete || !destinationBrandId) return;
    const response = await axiosInstance.delete(`/brands/${brandToDelete.id}?moveTo=${destinationBrandId}`, {
      headers: { 'x-admin-password': password }
    });
    if (response.data.success) {
      const targetBrandObj = brands.find(b => b.id === parseInt(destinationBrandId));
      const targetName = targetBrandObj ? targetBrandObj.brand_name : `ID ${destinationBrandId}`;
      showToast(`Brand "${brandToDelete.brand_name}" deleted, products migrated to "${targetName}".`);
      fetchBrands();
      setBrandToDelete(null);
      setDestinationBrandId('');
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

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-100 flex items-center space-x-2">
            <Tag className="h-6 w-6 text-indigo-400" />
            <span>Brand Management</span>
          </h2>
          <p className="text-slate-400 text-xs mt-1">Configure catalog manufacturers and migrate products.</p>
        </div>
        <button
          onClick={() => navigate('/products')}
          className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold px-4 py-3 rounded-xl flex items-center space-x-2 border border-slate-750 shadow-md cursor-pointer"
        >
          <span>&larr; Back to Catalog</span>
        </button>
      </div>

      {/* Analytics widgets */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="glass-card rounded-2xl border border-slate-800 p-5 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-slate-500 font-semibold block uppercase">Total Brands Registered</span>
            <span className="text-xl font-bold text-slate-200 mt-0.5 block">{brands.length} brands</span>
          </div>
          <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl text-indigo-400">
            <Award className="h-5 w-5" />
          </div>
        </div>

        <div className="glass-card rounded-2xl border border-slate-800 p-5 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-slate-500 font-semibold block uppercase">Active Brands</span>
            <span className="text-xl font-bold text-indigo-400 mt-0.5 block">
              {brands.filter(b => b.product_count > 0).length} brands
            </span>
          </div>
          <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl text-indigo-400">
            <Layers className="h-5 w-5" />
          </div>
        </div>

        <div className="glass-card rounded-2xl border border-slate-800 p-5 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-slate-500 font-semibold block uppercase">Unused Brands</span>
            <span className="text-xl font-bold text-slate-200 mt-0.5 block">
              {brands.filter(b => b.product_count === 0).length} brands
            </span>
          </div>
          <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl text-indigo-400">
            <TrendingUp className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* Toolbar Search */}
      <div className="glass-card rounded-2xl border border-slate-800 p-4 flex flex-wrap items-center gap-4">
        <div className="relative flex-1 max-w-md">
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500">
            <Search className="h-4 w-4" />
          </span>
          <input
            type="text"
            placeholder="Search brands by name or description..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-900 border border-slate-850 rounded-xl py-2 pl-10 pr-4 text-xs text-slate-200 placeholder-slate-650 focus:outline-none focus:border-indigo-500"
          />
        </div>
      </div>

      {/* Brands Table */}
      <div className="glass-card rounded-2xl border border-slate-800 overflow-hidden shadow-xl">
        {loading && brands.length === 0 ? (
          <div className="p-12 text-center text-slate-500 text-xs">
            Loading brands list...
          </div>
        ) : brands.length === 0 ? (
          <div className="p-12 text-center text-slate-500 text-xs">
            No brands found. Go to the Catalog to quick add new brands.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-[10px] text-slate-400 font-bold uppercase bg-slate-900/40">
                  <th className="py-4 px-6">Brand Name</th>
                  <th className="py-4 px-6">Description</th>
                  <th className="py-4 px-6 text-center">Linked Products</th>
                  <th className="py-4 px-6 text-center">Created Date</th>
                  <th className="py-4 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-xs">
                {brands.map((brand) => (
                  <tr key={brand.id} className="hover:bg-slate-900/10 transition-colors">
                    <td className="py-4 px-6 font-bold text-slate-200">
                      {brand.brand_name}
                    </td>
                    <td className="py-4 px-6 text-slate-400 max-w-[200px] truncate" title={brand.description}>
                      {brand.description || '-'}
                    </td>
                    <td className="py-4 px-6 text-center font-bold text-indigo-400">
                      {brand.product_count} items
                    </td>
                    <td className="py-4 px-6 text-center text-slate-450">
                      {new Date(brand.created_at).toLocaleDateString()}
                    </td>
                    <td className="py-4 px-6 text-right">
                      <div className="flex items-center justify-end space-x-2">
                        <button
                          onClick={() => handleOpenEdit(brand)}
                          className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-indigo-400 hover:border-indigo-500/30 transition-all cursor-pointer"
                          title="Edit Brand"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        {brand.brand_name !== 'Uncategorized' && (
                          <button
                            onClick={() => triggerDeleteBrand(brand)}
                            className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-red-400 hover:border-red-500/30 transition-all cursor-pointer"
                            title="Delete Brand"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* EDIT BRAND MODAL */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={() => setIsEditModalOpen(false)}></div>
          <div className="relative glass-card rounded-2xl w-full max-w-md overflow-hidden shadow-2xl border border-slate-800 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between p-5 border-b border-slate-800 bg-slate-900/50">
              <h3 className="text-md font-bold text-slate-100 flex items-center space-x-2">
                <Edit2 className="h-5 w-5 text-indigo-400" />
                <span>Edit Brand Details</span>
              </h3>
              <button onClick={() => setIsEditModalOpen(false)} className="text-slate-400 hover:text-slate-200 transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit}>
              <div className="p-6 space-y-4">
                {editError && (
                  <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-xl flex items-start space-x-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{editError}</span>
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-400">Brand Name *</label>
                  <input
                    type="text"
                    name="brand_name"
                    required
                    value={editForm.brand_name}
                    onChange={handleEditNameChange}
                    className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all ${
                      fieldErrors.brand_name ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                    }`}
                  />
                  {fieldErrors.brand_name && (
                    <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.brand_name}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-400">Description (Optional)</label>
                  <textarea
                    name="description"
                    value={editForm.description}
                    onChange={handleEditDescChange}
                    rows={3}
                    className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all resize-none ${
                      fieldErrors.description ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                    }`}
                  />
                  {fieldErrors.description && (
                    <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.description}</p>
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
                  disabled={editLoading}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg shadow-lg shadow-indigo-600/20 transition-all cursor-pointer"
                >
                  {editLoading ? 'Updating...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MIGRATION/MOVEMENT OFFER DIALOG */}
      {isMigrationDialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={() => setIsMigrationDialogOpen(false)}></div>
          <div className="relative glass-card rounded-2xl w-full max-w-md overflow-hidden shadow-2xl border border-slate-800 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between p-5 border-b border-slate-800 bg-slate-900/50">
              <div className="flex items-center space-x-2.5 text-amber-400">
                <ArrowRightLeft className="h-5 w-5" />
                <h3 className="text-md font-bold">Migration Required</h3>
              </div>
              <button onClick={() => setIsMigrationDialogOpen(false)} className="text-slate-400 hover:text-slate-200">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-slate-300 text-xs leading-relaxed">
                This brand <strong>"{brandToDelete?.brand_name}"</strong> cannot be deleted directly because <strong>{brandToDelete?.product_count}</strong> products are currently linked to it.
              </p>
              <p className="text-slate-400 text-[11px] leading-relaxed">
                Please choose a destination brand to automatically move all these products to, then authorize the delete operation:
              </p>

              <div className="space-y-1 text-left">
                <label className="text-[11px] font-semibold text-slate-400">Select Destination Brand *</label>
                <AutocompleteDropdown
                  options={brands.filter(b => b.id !== brandToDelete?.id)}
                  value={destinationBrandId}
                  onChange={(val) => setDestinationBrandId(val)}
                  labelKey="brand_name"
                  valueKey="id"
                  placeholder="Search or select brand..."
                  required
                />
              </div>
            </div>

            <div className="flex items-center justify-end space-x-3 p-5 border-t border-slate-800 bg-slate-900/50">
              <button
                type="button"
                onClick={() => {
                  setIsMigrationDialogOpen(false);
                  setBrandToDelete(null);
                }}
                className="px-4 py-2 bg-slate-850 hover:bg-slate-800 text-slate-300 text-xs font-semibold rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setIsMigrationDialogOpen(false);
                  setVerifyMessage(`Please verify your password to migrate products and delete brand "${brandToDelete?.brand_name}".`);
                  setVerifyCallback(() => handleDeleteMigratedWithPassword);
                  setIsVerifyOpen(true);
                }}
                disabled={!destinationBrandId}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold rounded-lg shadow-lg shadow-amber-600/20 disabled:opacity-30 cursor-pointer"
              >
                Migrate & Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Stage 1 Confirmation Dialog (when product count is 0) */}
      <ConfirmDialog
        isOpen={isConfirmDeleteOpen}
        onClose={() => setIsConfirmDeleteOpen(false)}
        onConfirm={() => {
          setVerifyMessage(`Please verify your password to delete brand "${brandToDelete?.brand_name}".`);
          setVerifyCallback(() => handleDeleteDirectWithPassword);
          setIsVerifyOpen(true);
        }}
        title="Delete Brand"
        message={`Are you sure you want to delete the brand "${brandToDelete?.brand_name}"? This action cannot be undone.`}
      />

      {/* Stage 2 Password Verification */}
      <VerificationModal
        isOpen={isVerifyOpen}
        onClose={() => {
          setIsVerifyOpen(false);
          setBrandToDelete(null);
        }}
        onConfirm={verifyCallback}
        message={verifyMessage}
      />
    </div>
  );
};

export default BrandManagement;
