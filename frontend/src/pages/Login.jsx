import React, { useState, useContext, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { LogIn, Mail, Lock, AlertCircle, Warehouse, Eye, EyeOff } from 'lucide-react';

const Login = () => {
  const { login, token, isDbConnected } = useContext(AuthContext);
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({ email: '', password: '' });

  // Get the redirect path from state or default to home '/'
  const from = location.state?.from?.pathname || '/';

  useEffect(() => {
    // If not connected to DB, redirect to setup first
    if (!isDbConnected) {
      navigate('/db-setup');
      return;
    }
    // If already logged in, redirect home
    if (token) {
      navigate(from, { replace: true });
    }
  }, [token, isDbConnected, navigate, from]);

  const handleEmailChange = (e) => {
    const val = e.target.value;
    setEmail(val);
    const emailVal = val.trim();
    if (emailVal && /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(emailVal) && !emailVal.includes('..') && !emailVal.endsWith('.')) {
      setFieldErrors(prev => ({ ...prev, email: '' }));
    }
  };

  const handlePasswordChange = (e) => {
    const val = e.target.value;
    setPassword(val);
    if (val && val.length >= 8) {
      setFieldErrors(prev => ({ ...prev, password: '' }));
    }
  };

  const validate = () => {
    const errors = {};
    const trimmedEmail = email.trim();
    
    if (!trimmedEmail) {
      errors.email = 'Email address is required.';
    } else {
      const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
      if (!emailRegex.test(trimmedEmail) || trimmedEmail.includes('..') || trimmedEmail.endsWith('.')) {
        errors.email = 'Enter a valid email address.';
      }
    }

    if (!password) {
      errors.password = 'Password is required.';
    } else if (password.length < 8) {
      errors.password = 'Password must be at least 8 characters.';
    }

    setFieldErrors(errors);

    const errorKeys = Object.keys(errors);
    if (errorKeys.length > 0) {
      const firstKey = errorKeys[0];
      const inputEl = document.querySelector(`input[name="${firstKey}"]`);
      if (inputEl) {
        inputEl.focus();
        inputEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return false;
    }
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setError('');
    setLoading(true);

    try {
      const res = await login(email.trim(), password);
      if (res.success) {
        navigate(from, { replace: true });
      } else {
        setError(res.message || 'Invalid email or password.');
      }
    } catch (err) {
      setError('An unexpected network error occurred.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_60%_at_50%_-20%,rgba(99,102,241,0.15),rgba(255,255,255,0))]"></div>
      
      <div className="w-full max-w-md glass-card rounded-3xl shadow-2xl p-8 relative border border-slate-800/80 animate-in fade-in slide-in-from-bottom-5 duration-300">
        
        {/* Brand Header */}
        <div className="flex flex-col items-center mb-8">
          <div className="p-4 bg-indigo-500/10 text-indigo-400 rounded-2xl mb-4 border border-indigo-500/20 shadow-lg shadow-indigo-500/5">
            <Warehouse className="h-10 w-10" />
          </div>
          <h2 className="text-2xl font-bold text-slate-100">Welcome Back</h2>
          <p className="text-slate-400 text-xs text-center mt-2">
            Thirumala Marketers - Wholesale Inventory Control
          </p>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 flex items-start space-x-3 text-xs leading-relaxed">
            <AlertCircle className="h-5 w-5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-400">Email Address</label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                <Mail className="h-4 w-4" />
              </span>
              <input
                type="email"
                name="email"
                required
                value={email}
                onChange={handleEmailChange}
                placeholder="admin@thirumala.com"
                className={`w-full bg-slate-900 border rounded-xl pl-10 pr-4 py-2.5 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-indigo-500/30 transition-all ${
                  fieldErrors.email 
                    ? 'border-red-500 focus:border-red-500' 
                    : 'border-slate-800 focus:border-indigo-500'
                }`}
              />
            </div>
            {fieldErrors.email && (
              <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.email}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between items-center">
              <label className="text-xs font-semibold text-slate-400">Password</label>
            </div>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                <Lock className="h-4 w-4" />
              </span>
              <input
                type={showPassword ? "text" : "password"}
                name="password"
                required
                value={password}
                onChange={handlePasswordChange}
                placeholder="••••••••"
                className={`w-full bg-slate-900 border rounded-xl pl-10 pr-10 py-2.5 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-indigo-500/30 transition-all ${
                  fieldErrors.password 
                    ? 'border-red-500 focus:border-red-500' 
                    : 'border-slate-800 focus:border-indigo-500'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-500 hover:text-slate-350 cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {fieldErrors.password && (
              <p className="text-red-500 text-[10px] mt-1 pl-1">{fieldErrors.password}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-6 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl py-3 text-sm font-semibold shadow-lg shadow-indigo-600/20 hover:shadow-indigo-500/30 transition-all flex items-center justify-center cursor-pointer disabled:opacity-50"
          >
            {loading ? (
              <div className="h-5 w-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            ) : (
              <span className="flex items-center space-x-2">
                <LogIn className="h-4 w-4" />
                <span>Sign In</span>
              </span>
            )}
          </button>
        </form>

        <div className="mt-8 pt-6 border-t border-slate-900 text-center">
          <p className="text-[10px] text-slate-600">
            For initial testing, use:<br/>
            Email: <span className="text-indigo-500 font-medium">admin@thirumala.com</span> | Password: <span className="text-indigo-500 font-medium">adminpassword</span>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
