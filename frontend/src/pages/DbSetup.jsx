import React, { useState, useContext, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { Database, AlertCircle, CheckCircle2 } from 'lucide-react';

const DbSetup = () => {
  const { setupDatabase, isDbConnected, checkDbStatus } = useContext(AuthContext);
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    host: 'localhost',
    port: '3306',
    username: 'root',
    password: 'Praveen@1978',
    database: 'Thirumala_Marketers'
  });

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    // If DB is already connected, redirect out to login
    if (isDbConnected) {
      navigate('/login');
    }
  }, [isDbConnected, navigate]);

  const handleChange = (e) => {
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

  const validateDbForm = () => {
    const errors = {};
    if (!formData.host.trim()) {
      errors.host = 'Database host is required.';
    }

    const portVal = formData.port.trim();
    if (!portVal) {
      errors.port = 'Port number is required.';
    } else {
      const portNum = parseInt(portVal, 10);
      if (isNaN(portNum) || portNum < 1 || portNum > 65535) {
        errors.port = 'Port must be a number between 1 and 65535.';
      }
    }

    if (!formData.username.trim()) {
      errors.username = 'Database username is required.';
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!validateDbForm()) return;
    setLoading(true);

    try {
      const res = await setupDatabase({
        host: formData.host.trim(),
        port: formData.port.trim(),
        username: formData.username.trim(),
        password: formData.password,
        database: formData.database
      });
      if (res.success) {
        setSuccess('Database connected and initialized successfully! Redirecting...');
        setTimeout(() => {
          navigate('/login');
        }, 2000);
      } else {
        setError(res.message || 'Failed to establish database connection.');
      }
    } catch (err) {
      setError('An unexpected error occurred during database setup.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(120,119,198,0.15),rgba(255,255,255,0))]"></div>
      
      <div className="w-full max-w-lg glass-card rounded-3xl shadow-2xl p-8 relative border border-slate-800/80 animate-in fade-in slide-in-from-bottom-5 duration-300">
        
        <div className="flex flex-col items-center mb-8">
          <div className="p-4 bg-indigo-500/10 text-indigo-400 rounded-2xl mb-4 border border-indigo-500/20 shadow-lg shadow-indigo-500/5">
            <Database className="h-10 w-10 animate-pulse" />
          </div>
          <h2 className="text-2xl font-bold text-slate-100">Database Connection Required</h2>
          <p className="text-slate-400 text-xs text-center mt-2 max-w-sm">
            Thirumala Marketers inventory system requires connection to your existing MySQL database. Please verify your local connection details.
          </p>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 flex items-start space-x-3 text-xs leading-relaxed">
            <AlertCircle className="h-5 w-5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="mb-6 p-4 rounded-xl bg-green-500/10 border border-green-500/20 text-green-400 flex items-start space-x-3 text-xs leading-relaxed">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-400">Database Host</label>
              <input
                type="text"
                name="host"
                required
                value={formData.host}
                onChange={handleChange}
                placeholder="e.g., localhost"
                className={`w-full bg-slate-900 border rounded-xl px-4 py-2.5 text-sm text-slate-200 focus:outline-none transition-all ${
                  fieldErrors.host ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                }`}
              />
              {fieldErrors.host && (
                <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.host}</p>
              )}
            </div>
            
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-400">Port Number</label>
              <input
                type="text"
                name="port"
                required
                value={formData.port}
                onChange={handleChange}
                placeholder="e.g., 3306"
                className={`w-full bg-slate-900 border rounded-xl px-4 py-2.5 text-sm text-slate-200 focus:outline-none transition-all ${
                  fieldErrors.port ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
                }`}
              />
              {fieldErrors.port && (
                <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.port}</p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-400">Database Username</label>
            <input
              type="text"
              name="username"
              required
              value={formData.username}
              onChange={handleChange}
              placeholder="e.g., root"
              className={`w-full bg-slate-900 border rounded-xl px-4 py-2.5 text-sm text-slate-200 focus:outline-none transition-all ${
                fieldErrors.username ? 'border-red-500 focus:border-red-500' : 'border-slate-800 focus:border-indigo-500'
              }`}
            />
            {fieldErrors.username && (
              <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.username}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-400">Database Password</label>
            <input
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              placeholder="Enter DB password"
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-400">Database Name (Schema)</label>
            <input
              type="text"
              name="database"
              required
              disabled
              value={formData.database}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-500 cursor-not-allowed"
            />
            <span className="text-[10px] text-slate-500">Connecting strictly to your existing "Thirumala_Marketers" schema.</span>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-6 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl py-3 text-sm font-semibold shadow-lg shadow-indigo-600/20 hover:shadow-indigo-500/30 transition-all flex items-center justify-center cursor-pointer disabled:opacity-50"
          >
            {loading ? (
              <div className="h-5 w-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            ) : (
              'Connect & Initialize Database'
            )}
          </button>
        </form>
      </div>
    </div>
  );
};

export default DbSetup;
