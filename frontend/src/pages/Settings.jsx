import React, { useState, useContext, useEffect } from 'react';
import axiosInstance from '../utils/axiosInstance';
import { AuthContext } from '../context/AuthContext';
import ConfirmDialog from '../components/ConfirmDialog';
import VerificationModal from '../components/VerificationModal';
import { exportToCSV } from '../utils/exportUtils';
import {
  Settings,
  Lock,
  Warehouse,
  Database,
  Download,
  AlertCircle,
  CheckCircle2,
  Trash2,
  Mail,
  ShieldAlert,
  FileSpreadsheet,
  RefreshCw,
  X,
  Sun,
  Moon
} from 'lucide-react';

const SettingsPage = () => {
  const { logout, user, checkAuth } = useContext(AuthContext);

  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'dark');

  useEffect(() => {
    const handleThemeChange = (e) => {
      setTheme(e.detail);
    };
    window.addEventListener('theme-change', handleThemeChange);
    return () => window.removeEventListener('theme-change', handleThemeChange);
  }, []);

  const handleThemeSet = (nextTheme) => {
    if (nextTheme === 'light') {
      document.documentElement.classList.add('light');
    } else {
      document.documentElement.classList.remove('light');
    }
    localStorage.setItem('theme', nextTheme);
    window.dispatchEvent(new CustomEvent('theme-change', { detail: nextTheme }));
  };

  // Business Name state
  const [businessName, setBusinessName] = useState('');
  const [bizError, setBizError] = useState('');
  const [bizSuccess, setBizSuccess] = useState('');
  const [bizLoading, setBizLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  // Administrator Settings state
  const [adminEmailData, setAdminEmailData] = useState({
    currentPassword: '',
    newEmail: ''
  });
  const [adminPassData, setAdminPassData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [adminError, setAdminError] = useState('');
  const [adminSuccess, setAdminSuccess] = useState('');
  const [adminLoading, setAdminLoading] = useState(false);

  // Date Cleanups state
  const [activityFrom, setActivityFrom] = useState('');
  const [activityTo, setActivityTo] = useState('');
  const [salesFrom, setSalesFrom] = useState('');
  const [salesTo, setSalesTo] = useState('');

  // Backup states
  const [backupLoading, setBackupLoading] = useState(false);
  const [csvLoading, setCsvLoading] = useState(false);
  const [backupSuccess, setBackupSuccess] = useState('');

  // Confirmation Modals State
  const [cleanupAction, setCleanupAction] = useState(null); // 'activity_range', 'sales_range', 'products', 'customers', 'inventory', 'sales', 'notifications', 'activity', 'all'
  const [isConfirmCleanupOpen, setIsConfirmCleanupOpen] = useState(false);
  const [isVerifyOpen, setIsVerifyOpen] = useState(false);
  
  // "Delete Everything" Input state
  const [deleteConfirmationText, setDeleteConfirmationText] = useState('');

  // Toast notifications state
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 4000);
  };

  const fetchSettings = async () => {
    try {
      const response = await axiosInstance.get('/settings');
      if (response.data.success) {
        setBusinessName(response.data.settings.business_name);
      }
    } catch (error) {
      console.error('Failed to load settings:', error);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleBizSubmit = async (e) => {
    e.preventDefault();
    setBizError('');
    setBizSuccess('');
    
    const trimmed = businessName.trim();
    const nameRegex = /^[a-zA-Z0-9\s&\-\.]+$/;
    let errorMsg = '';

    if (!trimmed) {
      errorMsg = 'Business name is required.';
    } else if (trimmed.length < 3) {
      errorMsg = 'Business name must be at least 3 characters.';
    } else if (trimmed.length > 100) {
      errorMsg = 'Business name cannot exceed 100 characters.';
    } else if (!nameRegex.test(trimmed)) {
      errorMsg = 'Business name can only contain letters, numbers, spaces, &, -, and .';
    } else if (/[<>]/g.test(trimmed)) {
      errorMsg = 'Business name cannot contain HTML tags.';
    }

    if (errorMsg) {
      setFieldErrors(prev => ({ ...prev, businessName: errorMsg }));
      const inputEl = document.querySelector('[name="businessName"]');
      if (inputEl) inputEl.focus();
      return;
    }
    setBizLoading(true);

    try {
      const response = await axiosInstance.put('/settings/business-name', { business_name: trimmed });
      if (response.data.success) {
        setBizSuccess('Business name updated successfully. Refreshing layout...');
        setTimeout(() => {
          window.location.reload();
        }, 1500);
      }
    } catch (err) {
      setBizError(err.response?.data?.message || 'Failed to update business name.');
    } finally {
      setBizLoading(false);
    }
  };

  const validateEmailForm = () => {
    const errors = {};
    const emailVal = adminEmailData.newEmail ? adminEmailData.newEmail.trim() : '';

    if (!emailVal) {
      errors.newEmail = 'New email is required.';
    } else if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(emailVal) || emailVal.includes('..') || emailVal.endsWith('.')) {
      errors.newEmail = 'Please enter a valid email address.';
    }

    if (!adminEmailData.currentPassword) {
      errors.currentPasswordEmail = 'Verify password is required.';
    }

    setFieldErrors(prev => ({ ...prev, ...errors }));

    const errorKeys = Object.keys(errors);
    if (errorKeys.length > 0) {
      const firstKey = errorKeys[0];
      const inputEl = document.querySelector(`[name="${firstKey === 'currentPasswordEmail' ? 'currentPasswordEmail' : firstKey}"]`);
      if (inputEl) inputEl.focus();
      return false;
    }
    return true;
  };

  // 1. Update Admin Email
  const handleUpdateEmail = async (e) => {
    e.preventDefault();
    setAdminError('');
    setAdminSuccess('');
    if (!validateEmailForm()) return;
    setAdminLoading(true);

    try {
      const response = await axiosInstance.put('/admin/email', {
        currentPassword: adminEmailData.currentPassword,
        newEmail: adminEmailData.newEmail.trim()
      });
      if (response.data.success) {
        setAdminSuccess('Email updated successfully. Updating session profile...');
        setAdminEmailData({ currentPassword: '', newEmail: '' });
        await checkAuth(); // Re-authenticate current session
      }
    } catch (err) {
      setAdminError(err.response?.data?.message || 'Failed to update email.');
    } finally {
      setAdminLoading(false);
    }
  };

  const handlePassChange = (e) => {
    setAdminPassData({
      ...adminPassData,
      [e.target.name]: e.target.value
    });
    setFieldErrors(prev => ({
      ...prev,
      [e.target.name]: ''
    }));
  };

  const validatePasswordForm = () => {
    const errors = {};
    if (!adminPassData.currentPassword) {
      errors.currentPassword = 'Current password is required.';
    }

    const newPass = adminPassData.newPassword;
    if (!newPass) {
      errors.newPassword = 'New password is required.';
    } else {
      const hasMinLength = newPass.length >= 8;
      const hasUppercase = /[A-Z]/.test(newPass);
      const hasLowercase = /[a-z]/.test(newPass);
      const hasNumber = /[0-9]/.test(newPass);
      const hasSpecial = /[!@#$%^&*(),.?":{}|<>]/.test(newPass);

      if (!hasMinLength || !hasUppercase || !hasLowercase || !hasNumber || !hasSpecial) {
        errors.newPassword = 'Password must be at least 8 characters long, contain an uppercase letter, a lowercase letter, a number, and a special character.';
      }
    }

    if (!adminPassData.confirmPassword) {
      errors.confirmPassword = 'Confirm password is required.';
    } else if (adminPassData.newPassword !== adminPassData.confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }

    setFieldErrors(prev => ({ ...prev, ...errors }));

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

  // 2. Update Admin Password
  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    setAdminError('');
    setAdminSuccess('');
    if (!validatePasswordForm()) return;
    setAdminLoading(true);

    try {
      const response = await axiosInstance.put('/admin/password', {
        currentPassword: adminPassData.currentPassword,
        newPassword: adminPassData.newPassword,
        confirmPassword: adminPassData.confirmPassword
      });
      if (response.data.success) {
        setAdminSuccess('Password updated successfully.');
        setAdminPassData({ currentPassword: '', newPassword: '', confirmPassword: '' });
      }
    } catch (err) {
      setAdminError(err.response?.data?.message || 'Failed to change password.');
    } finally {
      setAdminLoading(false);
    }
  };

  // 3. Download SQL Backup
  const handleBackup = async () => {
    setBackupLoading(true);
    setBackupSuccess('');
    try {
      const response = await axiosInstance.get('/settings/backup', {
        responseType: 'blob'
      });
      
      const blob = new Blob([response.data], { type: 'application/sql' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `thirumala_backup_${new Date().toISOString().split('T')[0]}.sql`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      
      setBackupSuccess('Database SQL schema and data exported successfully!');
    } catch (error) {
      console.error('Backup failed:', error);
      showToast('Could not download database backup.', 'danger');
    } finally {
      setBackupLoading(false);
    }
  };

  // 4. Batch Download CSV Reports
  const handleDownloadCSVs = async () => {
    setCsvLoading(true);
    try {
      // Seq 1: Fetch and Export Products
      const prodRes = await axiosInstance.get('/products');
      if (prodRes.data.success) {
        const headers = ['ID', 'Name', 'Brand', 'Manufacturing Date', 'Expiry Date', 'Purchase Price', 'Selling Price', 'Current Stock', 'Min Limit', 'Expected Sales Date'];
        const rows = prodRes.data.products.map(p => [
          p.id, p.name, p.brand, p.manufacturing_date.split('T')[0], p.expiry_date.split('T')[0], p.purchase_price, p.selling_price, p.current_stock, p.minimum_stock_limit, p.expected_sales_date.split('T')[0]
        ]);
        exportToCSV('Backups_Products', headers, rows);
      }

      // Seq 2: Fetch and Export Inventory HISTORY
      const invRes = await axiosInstance.get('/inventory');
      if (invRes.data.success) {
        const headers = ['Record ID', 'Product ID', 'Product Name', 'Brand', 'Quantity Added', 'Purchase Price', 'Expiry Date', 'Date Added'];
        const rows = invRes.data.history.map(h => [
          h.id, h.product_id, h.product_name, h.product_brand, h.quantity_added, h.purchase_price, h.expiry_date.split('T')[0], h.date_added.split('T')[0]
        ]);
        exportToCSV('Backups_Inventory', headers, rows);
      }

      // Seq 3: Fetch and Export Customers
      const custRes = await axiosInstance.get('/customers');
      if (custRes.data.success) {
        const headers = ['ID', 'Shop Name', 'Owner Name', 'Phone Number', 'GSTIN', 'Address', 'Notes'];
        const rows = custRes.data.customers.map(c => [
          c.id, c.shop_name, c.name, c.phone_number, c.gst_number || 'N/A', c.address, c.notes || ''
        ]);
        exportToCSV('Backups_Customers', headers, rows);
      }

      // Seq 4: Fetch and Export Sales
      const salesRes = await axiosInstance.get('/sales');
      if (salesRes.data.success) {
        const headers = ['Record ID', 'Sale Date', 'Customer Shop', 'Product Name', 'Brand', 'Quantity Sold', 'Remarks'];
        const rows = salesRes.data.sales.map(s => [
          s.id, s.sale_date.split('T')[0], s.customer_shop, s.product_name, s.product_brand, s.quantity_sold, s.remarks || ''
        ]);
        exportToCSV('Backups_Sales', headers, rows);
      }

      // Seq 5: Fetch and Export Activity Logs
      const actRes = await axiosInstance.get('/activity');
      if (actRes.data.success) {
        const headers = ['Log ID', 'Activity Description', 'Timestamp'];
        const rows = actRes.data.logs.map(l => [
          l.id, l.description, new Date(l.created_at).toLocaleString()
        ]);
        exportToCSV('Backups_Activity_Logs', headers, rows);
      }

      showToast('All 5 CSV sheets downloaded successfully.');
    } catch (error) {
      console.error(error);
      showToast('Error exporting tables to CSV.', 'danger');
    } finally {
      setCsvLoading(false);
    }
  };

  // Trigger Action Confirmations
  const triggerCleanup = (action) => {
    if (action === 'activity_range' && (!activityFrom || !activityTo)) {
      showToast('Please select From and To dates for Activity logs.', 'danger');
      return;
    }
    if (action === 'sales_range' && (!salesFrom || !salesTo)) {
      showToast('Please select From and To dates for Sales data.', 'danger');
      return;
    }
    setCleanupAction(action);
    setDeleteConfirmationText('');
    setIsConfirmCleanupOpen(true);
  };

  const executeCleanupWithPassword = async (password) => {
    let url = '';
    let method = 'DELETE';
    let successMsg = '';

    switch (cleanupAction) {
      case 'activity_range':
        url = `/activity/range?from=${activityFrom}&to=${activityTo}`;
        successMsg = 'Activity logs cleared successfully.';
        break;
      case 'sales_range':
        url = `/sales/range?from=${salesFrom}&to=${salesTo}`;
        successMsg = 'Sales data cleared and product stocks restored.';
        break;
      case 'products':
        url = '/database/products';
        successMsg = 'All products and dependencies deleted successfully.';
        break;
      case 'customers':
        url = '/database/customers';
        successMsg = 'All customer accounts and histories deleted successfully.';
        break;
      case 'inventory':
        url = '/database/inventory';
        successMsg = 'Inventory replenishment history cleared successfully.';
        break;
      case 'sales':
        url = '/database/sales';
        successMsg = 'All sales logs cleared and stocks restored successfully.';
        break;
      case 'notifications':
        url = '/database/notifications';
        successMsg = 'All alerts and notifications cleared.';
        break;
      case 'activity':
        url = '/database/activity';
        successMsg = 'Activity logs history cleared successfully.';
        break;
      case 'all':
        if (deleteConfirmationText !== 'DELETE') {
          showToast('Invalid confirmation keyword. Database reset aborted.', 'danger');
          return;
        }
        url = '/database/all';
        successMsg = 'Database wiped! All application data has been permanently cleared.';
        break;
      default:
        return;
    }

    const response = await axiosInstance({
      url,
      method,
      headers: { 'x-admin-password': password }
    });

    if (response.data.success) {
      showToast(successMsg);
      window.dispatchEvent(new CustomEvent('refresh-notifications'));
      
      // Reset date inputs if applicable
      if (cleanupAction === 'activity_range') {
        setActivityFrom('');
        setActivityTo('');
      } else if (cleanupAction === 'sales_range') {
        setSalesFrom('');
        setSalesTo('');
      }

      if (cleanupAction === 'all') {
        // Force user to log back in to refresh all data caches securely
        setTimeout(() => {
          logout();
          window.location.href = '/login';
        }, 2000);
      }
    }
    
    // Cleanup states
    setCleanupAction(null);
    setDeleteConfirmationText('');
  };

  const getConfirmationMessage = () => {
    switch (cleanupAction) {
      case 'activity_range':
        return `This will permanently remove activity logs between the selected dates (${activityFrom} to ${activityTo}). Continue?`;
      case 'sales_range':
        return `This will permanently delete all sales transactions between ${salesFrom} and ${salesTo} and restore stock quantities back to products. Continue?`;
      case 'products':
        return 'WARNING: This will permanently delete all products in the catalog along with all historical replenishments and sales log records. This action cannot be undone. Continue?';
      case 'customers':
        return 'WARNING: This will permanently delete all retail customer profiles and their associated purchasing histories. Continue?';
      case 'inventory':
        return 'This will clear all inventory history logs (timeline replenishments). Leftover product stocks will remain unchanged. Continue?';
      case 'sales':
        return 'WARNING: This will erase the entire sales history database and restore all sold quantities back into product stocks. Continue?';
      case 'notifications':
        return 'This will clear all system warnings and read/unread notifications. Continue?';
      case 'activity':
        return 'This will clear all historical logs in the admin activity feed. Continue?';
      case 'all':
        return 'WARNING: This action will permanently erase all application data and cannot be undone. To proceed, please type "DELETE" below.';
      default:
        return 'Are you sure you want to run this cleanup action?';
    }
  };

  return (
    <div className="flex-1 p-6 space-y-6 overflow-y-auto relative">
      {/* Toast popup */}
      {toast.show && (
        <div className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-2xl border flex items-center space-x-2.5 animate-in slide-in-from-bottom-5 duration-300 ${
          toast.type === 'success' 
            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' 
            : 'bg-red-500/10 text-red-400 border-red-500/20'
        }`}>
          <span>{toast.message}</span>
        </div>
      )}

      {/* Title */}
      <div>
        <h2 className="text-2xl font-bold text-slate-100">Settings & Backups</h2>
        <p className="text-slate-400 text-xs mt-1">Configure business details, credentials, backups, and execute database cleanups.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Left Side: Brand Settings & Database backups */}
        <div className="space-y-6">
          {/* Business Info Form */}
          <div className="glass-card rounded-2xl border border-slate-800 p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wider flex items-center space-x-2">
              <Warehouse className="h-4.5 w-4.5 text-indigo-400" />
              <span>Business Settings</span>
            </h3>

            {bizError && (
              <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-xl flex items-center space-x-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{bizError}</span>
              </div>
            )}

            {bizSuccess && (
              <div className="p-3 bg-green-500/10 border border-green-500/20 text-green-400 text-xs rounded-xl flex items-center space-x-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{bizSuccess}</span>
              </div>
            )}

            <form onSubmit={handleBizSubmit} className="space-y-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-400">Business Name</label>
                <input
                  type="text"
                  name="businessName"
                  required
                  value={businessName}
                  onChange={(e) => {
                    setBusinessName(e.target.value);
                    if (e.target.value.trim().length >= 3) {
                      setFieldErrors(prev => ({ ...prev, businessName: '' }));
                    }
                  }}
                  className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all ${
                    fieldErrors.businessName ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                  }`}
                />
                {fieldErrors.businessName && (
                  <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.businessName}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={bizLoading}
                className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold px-4 py-2.5 rounded-xl cursor-pointer disabled:opacity-50 transition-colors"
              >
                {bizLoading ? 'Saving...' : 'Update Business Name'}
              </button>
            </form>
          </div>

          {/* Database Backup Tool */}
          <div className="glass-card rounded-2xl border border-slate-800 p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wider flex items-center space-x-2">
              <Database className="h-4.5 w-4.5 text-indigo-400" />
              <span>Database Backups</span>
            </h3>

            <p className="text-xs text-slate-400 leading-relaxed">
              Generate snapshots of your database table structure and entries. Keep copies locally for safety.
            </p>

            {backupSuccess && (
              <div className="p-3 bg-green-500/10 border border-green-500/20 text-green-400 text-xs rounded-xl flex items-center space-x-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{backupSuccess}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={handleBackup}
                disabled={backupLoading}
                className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold px-4 py-2.5 rounded-xl flex items-center space-x-2 shadow-lg shadow-indigo-600/20 cursor-pointer disabled:opacity-50 transition-colors"
              >
                <Download className="h-4.5 w-4.5" />
                <span>{backupLoading ? 'Exporting SQL...' : 'Download SQL Backup'}</span>
              </button>

              <button
                onClick={handleDownloadCSVs}
                disabled={csvLoading}
                className="bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-300 text-xs font-semibold px-4 py-2.5 rounded-xl flex items-center space-x-2 cursor-pointer disabled:opacity-50 transition-colors"
              >
                <FileSpreadsheet className="h-4.5 w-4.5 text-emerald-450" />
                <span>{csvLoading ? 'Exporting CSVs...' : 'Download CSV Reports'}</span>
              </button>
            </div>
          </div>

          {/* Theme Preference Settings Card */}
          <div className="glass-card rounded-2xl border border-slate-800 p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wider flex items-center space-x-2">
              <Sun className="h-4.5 w-4.5 text-indigo-400" />
              <span>Theme Preference</span>
            </h3>

            <p className="text-xs text-slate-400 leading-relaxed">
              Configure the default appearance of Thirumala Marketers Inventory Hub. Prefer a dark or light aesthetic?
            </p>

            <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800 w-fit">
              <button
                type="button"
                onClick={() => handleThemeSet('dark')}
                className={`px-4 py-2 text-xs font-semibold rounded-lg flex items-center space-x-2 cursor-pointer transition-all ${
                  theme === 'dark'
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Moon className="h-4 w-4" />
                <span>Dark Theme</span>
              </button>
              <button
                type="button"
                onClick={() => handleThemeSet('light')}
                className={`px-4 py-2 text-xs font-semibold rounded-lg flex items-center space-x-2 cursor-pointer transition-all ${
                  theme === 'light'
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Sun className="h-4 w-4" />
                <span>Light Theme</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Side: Admin Account Settings */}
        <div className="glass-card rounded-2xl border border-slate-800 p-6 space-y-6">
          <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wider flex items-center space-x-2">
            <Lock className="h-4.5 w-4.5 text-indigo-400" />
            <span>Administrator Account Settings</span>
          </h3>

          {adminError && (
            <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-xl flex items-center space-x-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{adminError}</span>
            </div>
          )}

          {adminSuccess && (
            <div className="p-3 bg-green-500/10 border border-green-500/20 text-green-400 text-xs rounded-xl flex items-center space-x-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{adminSuccess}</span>
            </div>
          )}

          {/* Email Update Panel */}
          <form onSubmit={handleUpdateEmail} className="space-y-3.5 pb-5 border-b border-slate-800/80">
            <h4 className="text-xs font-bold text-slate-300 flex items-center space-x-2">
              <Mail className="h-4 w-4 text-indigo-400" />
              <span>Update Email Settings</span>
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[10px] font-semibold text-slate-400">Current Login Email</label>
                <input
                  type="email"
                  disabled
                  value={user?.email || 'admin@thirumala.com'}
                  className="w-full bg-slate-950 border border-slate-900 text-slate-500 rounded-xl px-3 py-2 text-xs cursor-not-allowed"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-semibold text-slate-400">New Email Address</label>
                <input
                  type="email"
                  name="newEmail"
                  required
                  value={adminEmailData.newEmail}
                  onChange={(e) => {
                    setAdminEmailData({ ...adminEmailData, newEmail: e.target.value });
                    setFieldErrors(prev => ({ ...prev, newEmail: '' }));
                  }}
                  placeholder="e.g. owner@thirumala.com"
                  className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all ${
                    fieldErrors.newEmail ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                  }`}
                />
                {fieldErrors.newEmail && (
                  <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.newEmail}</p>
                )}
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-semibold text-slate-400">Verify Password</label>
              <input
                type="password"
                name="currentPasswordEmail"
                required
                value={adminEmailData.currentPassword}
                onChange={(e) => {
                  setAdminEmailData({ ...adminEmailData, currentPassword: e.target.value });
                  setFieldErrors(prev => ({ ...prev, currentPasswordEmail: '' }));
                }}
                placeholder="Enter current password to save email"
                className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all ${
                  fieldErrors.currentPasswordEmail ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                }`}
              />
              {fieldErrors.currentPasswordEmail && (
                <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.currentPasswordEmail}</p>
              )}
            </div>
            <button
              type="submit"
              disabled={adminLoading}
              className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold px-4 py-2.5 rounded-xl cursor-pointer disabled:opacity-50 transition-colors"
            >
              {adminLoading ? 'Updating...' : 'Update Email'}
            </button>
          </form>

          {/* Password Update Panel */}
          <form onSubmit={handleUpdatePassword} className="space-y-3.5 pt-2">
            <h4 className="text-xs font-bold text-slate-300 flex items-center space-x-2">
              <Lock className="h-4 w-4 text-indigo-400" />
              <span>Change Login Password</span>
            </h4>
            <div className="space-y-1">
              <label className="text-[10px] font-semibold text-slate-400">Current Password</label>
              <input
                type="password"
                name="currentPassword"
                required
                value={adminPassData.currentPassword}
                onChange={handlePassChange}
                className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all ${
                  fieldErrors.currentPassword ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                }`}
              />
              {fieldErrors.currentPassword && (
                <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.currentPassword}</p>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[10px] font-semibold text-slate-400">New Password</label>
                <input
                  type="password"
                  name="newPassword"
                  required
                  placeholder="Min 8 characters, complex"
                  value={adminPassData.newPassword}
                  onChange={handlePassChange}
                  className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all ${
                    fieldErrors.newPassword ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                  }`}
                />
                {fieldErrors.newPassword && (
                  <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.newPassword}</p>
                )}
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-semibold text-slate-400">Confirm New Password</label>
                <input
                  type="password"
                  name="confirmPassword"
                  required
                  value={adminPassData.confirmPassword}
                  onChange={handlePassChange}
                  className={`w-full bg-slate-900 border rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none transition-all ${
                    fieldErrors.confirmPassword ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                  }`}
                />
                {fieldErrors.confirmPassword && (
                  <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.confirmPassword}</p>
                )}
              </div>
            </div>
            <button
              type="submit"
              disabled={adminLoading}
              className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold px-4 py-2.5 rounded-xl cursor-pointer disabled:opacity-50 transition-colors"
            >
              {adminLoading ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </div>
      </div>

      {/* Date Range Data Cleanups */}
      <div className="glass-card rounded-2xl border border-slate-800 p-6 space-y-6">
        <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wider flex items-center space-x-2">
          <Trash2 className="h-4.5 w-4.5 text-indigo-400" />
          <span>Data Cleanup (Select Period)</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Activity Log Cleanup */}
          <div className="p-5 bg-slate-900/40 border border-slate-850 rounded-2xl space-y-4">
            <h4 className="text-xs font-bold text-slate-300">Activity Log Cleanup</h4>
            <p className="text-[11px] text-slate-500">Permanently remove administration activity logs in the date range. Business inventories remain untouched.</p>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[10px] text-slate-400 font-semibold">From Date</label>
                <input
                  type="date"
                  value={activityFrom}
                  onChange={(e) => setActivityFrom(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-900 rounded-xl px-3 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] text-slate-400 font-semibold">To Date</label>
                <input
                  type="date"
                  value={activityTo}
                  onChange={(e) => setActivityTo(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-900 rounded-xl px-3 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <button
              onClick={() => triggerCleanup('activity_range')}
              className="bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500 hover:text-white px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer"
            >
              Delete Activity Logs
            </button>
          </div>

          {/* Sales Data Cleanup */}
          <div className="p-5 bg-slate-900/40 border border-slate-850 rounded-2xl space-y-4">
            <h4 className="text-xs font-bold text-slate-300">Sales Data Cleanup</h4>
            <p className="text-[11px] text-slate-500">Wipe sales logs in range. Quantities sold will automatically be restored back to product inventory stock.</p>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[10px] text-slate-400 font-semibold">From Date</label>
                <input
                  type="date"
                  value={salesFrom}
                  onChange={(e) => setSalesFrom(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-900 rounded-xl px-3 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] text-slate-400 font-semibold">To Date</label>
                <input
                  type="date"
                  value={salesTo}
                  onChange={(e) => setSalesTo(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-900 rounded-xl px-3 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <button
              onClick={() => triggerCleanup('sales_range')}
              className="bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500 hover:text-white px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer"
            >
              Delete Sales Data
            </button>
          </div>
        </div>
      </div>

      {/* Complete Database Cleanup */}
      <div className="glass-card rounded-2xl border border-slate-800 p-6 space-y-6">
        <div className="flex items-center space-x-3 text-red-400 pb-3 border-b border-slate-800">
          <ShieldAlert className="h-5 w-5 shrink-0" />
          <h3 className="text-sm font-bold uppercase tracking-wider">Complete Database Cleanup</h3>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          <button
            onClick={() => triggerCleanup('products')}
            className="p-4 bg-slate-900/40 border border-slate-850 hover:border-red-500/20 hover:bg-red-500/5 text-left rounded-xl transition-all group cursor-pointer"
          >
            <span className="text-xs font-bold text-slate-300 group-hover:text-red-400 block">Delete Products</span>
            <span className="text-[10px] text-slate-500 mt-1 block">Wipe catalog & history logs</span>
          </button>

          <button
            onClick={() => triggerCleanup('customers')}
            className="p-4 bg-slate-900/40 border border-slate-850 hover:border-red-500/20 hover:bg-red-500/5 text-left rounded-xl transition-all group cursor-pointer"
          >
            <span className="text-xs font-bold text-slate-300 group-hover:text-red-400 block">Delete Customers</span>
            <span className="text-[10px] text-slate-500 mt-1 block">Wipe retail accounts & logs</span>
          </button>

          <button
            onClick={() => triggerCleanup('inventory')}
            className="p-4 bg-slate-900/40 border border-slate-850 hover:border-red-500/20 hover:bg-red-500/5 text-left rounded-xl transition-all group cursor-pointer"
          >
            <span className="text-xs font-bold text-slate-300 group-hover:text-red-400 block">Delete Inventory History</span>
            <span className="text-[10px] text-slate-500 mt-1 block">Wipe replenish timelines</span>
          </button>

          <button
            onClick={() => triggerCleanup('sales')}
            className="p-4 bg-slate-900/40 border border-slate-850 hover:border-red-500/20 hover:bg-red-500/5 text-left rounded-xl transition-all group cursor-pointer"
          >
            <span className="text-xs font-bold text-slate-300 group-hover:text-red-400 block">Delete Sales History</span>
            <span className="text-[10px] text-slate-500 mt-1 block">Clear logs and restore stock</span>
          </button>

          <button
            onClick={() => triggerCleanup('notifications')}
            className="p-4 bg-slate-900/40 border border-slate-850 hover:border-red-500/20 hover:bg-red-500/5 text-left rounded-xl transition-all group cursor-pointer"
          >
            <span className="text-xs font-bold text-slate-300 group-hover:text-red-400 block">Delete Notifications</span>
            <span className="text-[10px] text-slate-500 mt-1 block">Clear system warning counts</span>
          </button>

          <button
            onClick={() => triggerCleanup('activity')}
            className="p-4 bg-slate-900/40 border border-slate-850 hover:border-red-500/20 hover:bg-red-500/5 text-left rounded-xl transition-all group cursor-pointer"
          >
            <span className="text-xs font-bold text-slate-300 group-hover:text-red-400 block">Delete Activity Logs</span>
            <span className="text-[10px] text-slate-500 mt-1 block">Clear admin action feed</span>
          </button>

          <button
            onClick={() => triggerCleanup('all')}
            className="p-4 bg-red-950/20 border border-red-900/40 hover:bg-red-900/20 hover:border-red-500/30 text-left rounded-xl transition-all lg:col-span-2 col-span-2 cursor-pointer"
          >
            <span className="text-xs font-extrabold text-red-400 block">DELETE EVERYTHING</span>
            <span className="text-[10px] text-red-500/70 mt-1 block">Wipe entire app database (Keep user credentials)</span>
          </button>
        </div>
      </div>

      {/* RENDER DYNAMIC CLEANUP CONFIRM DIALOG */}
      {isConfirmCleanupOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={() => setIsConfirmCleanupOpen(false)}></div>
          <div className="relative glass-card rounded-2xl w-full max-w-md overflow-hidden shadow-2xl border border-slate-800 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between p-5 border-b border-slate-800 bg-slate-900/50">
              <div className="flex items-center space-x-2.5 text-red-400">
                <ShieldAlert className="h-5 w-5" />
                <h3 className="text-md font-bold">Wipe Database Confirmation</h3>
              </div>
              <button onClick={() => setIsConfirmCleanupOpen(false)} className="text-slate-400 hover:text-slate-200">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-slate-300 text-xs leading-relaxed">{getConfirmationMessage()}</p>
              
              {cleanupAction === 'all' && (
                <div className="space-y-2">
                  <input
                    type="text"
                    required
                    placeholder="Type DELETE to confirm"
                    value={deleteConfirmationText}
                    onChange={(e) => setDeleteConfirmationText(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-red-400 focus:outline-none font-bold uppercase tracking-wider placeholder-slate-650"
                  />
                  <span className="text-[9px] text-slate-500 block">Wiping will close current session and restart the application dashboard.</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end space-x-3 p-5 border-t border-slate-800 bg-slate-900/50">
              <button
                type="button"
                onClick={() => {
                  setIsConfirmCleanupOpen(false);
                  setCleanupAction(null);
                  setDeleteConfirmationText('');
                }}
                className="px-4 py-2 bg-slate-850 hover:bg-slate-800 text-slate-300 text-xs font-semibold rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setIsConfirmCleanupOpen(false);
                  setIsVerifyOpen(true);
                }}
                disabled={cleanupAction === 'all' && deleteConfirmationText !== 'DELETE'}
                className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white text-xs font-semibold rounded-lg shadow-lg shadow-red-650/20 disabled:opacity-30 cursor-pointer"
              >
                Wipe Records
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Password verification */}
      <VerificationModal
        isOpen={isVerifyOpen}
        onClose={() => {
          setIsVerifyOpen(false);
          setCleanupAction(null);
          setDeleteConfirmationText('');
        }}
        onConfirm={executeCleanupWithPassword}
        message="Please verify your administrator password to authorize this cleanup/wipe operation."
      />
    </div>
  );
};

export default SettingsPage;
