import React, { useContext, useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import axiosInstance from '../utils/axiosInstance';
import {
  LayoutDashboard,
  Package,
  History,
  Users,
  ShoppingBag,
  Wallet,
  Calendar,
  BarChart3,
  Settings,
  LogOut,
  Warehouse
} from 'lucide-react';

const Sidebar = () => {
  const { logout, user } = useContext(AuthContext);
  const navigate = useNavigate();
  const [unreadCount, setUnreadCount] = useState(0);
  const [businessName, setBusinessName] = useState('Thirumala Marketers');

  const fetchUnreadAndSettings = async () => {
    try {
      const countRes = await axiosInstance.get('/notifications/unread');
      setUnreadCount(countRes.data.count);
      
      const settingsRes = await axiosInstance.get('/settings');
      if (settingsRes.data.success) {
        setBusinessName(settingsRes.data.settings.business_name);
      }
    } catch (error) {
      console.error('Sidebar data fetch failed:', error);
    }
  };

  useEffect(() => {
    fetchUnreadAndSettings();
    // Poll for notifications every 30 seconds
    const interval = setInterval(fetchUnreadAndSettings, 30000);
    return () => clearInterval(interval);
  }, []);

  const navItems = [
    { name: 'Dashboard', path: '/', icon: LayoutDashboard },
    { name: 'Products', path: '/products', icon: Package },
    { name: 'Inventory Replenish', path: '/inventory', icon: History },
    { name: 'Customers', path: '/customers', icon: Users },
    { name: 'Sales Log', path: '/sales', icon: ShoppingBag },
    { name: 'Outstanding Payments', path: '/outstanding', icon: Wallet },
    { name: 'Expiry Monitor', path: '/expiry', icon: Calendar },
    { name: 'Reports', path: '/reports', icon: BarChart3 },
    { name: 'Settings & Backups', path: '/settings', icon: Settings },
  ];

  return (
    <aside className="w-64 bg-slate-950 border-r border-slate-800 flex flex-col h-screen sticky top-0 shrink-0">
      {/* Brand Header */}
      <div className="p-6 border-b border-slate-800 flex items-center space-x-3">
        <div className="bg-indigo-600 p-2 rounded-xl text-white shadow-lg shadow-indigo-600/30">
          <Warehouse className="h-6 w-6" />
        </div>
        <div className="overflow-hidden">
          <h1 className="text-md font-bold text-slate-100 truncate">{businessName}</h1>
          <p className="text-[10px] text-indigo-400 font-semibold tracking-wider uppercase">Inventory Hub</p>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.name}
              to={item.path}
              className={({ isActive }) =>
                `flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 group ${
                  isActive
                    ? 'bg-indigo-600/10 text-indigo-400 border-l-4 border-indigo-500 pl-3'
                    : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200 pl-4'
                }`
              }
            >
              <div className="flex items-center space-x-3">
                <Icon className="h-5 w-5 shrink-0 transition-transform group-hover:scale-105" />
                <span>{item.name}</span>
              </div>
              {item.name === 'Dashboard' && unreadCount > 0 && (
                <span className="bg-red-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full animate-pulse shadow-md shadow-red-500/20">
                  {unreadCount}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* User Info & Logout Footer */}
      <div className="p-4 border-t border-slate-800 bg-slate-950">
        <div className="flex items-center justify-between p-2 rounded-xl bg-slate-900/50 border border-slate-900">
          <div className="overflow-hidden pr-2">
            <p className="text-xs font-semibold text-slate-200 truncate">{user?.name || 'Admin User'}</p>
            <p className="text-[10px] text-slate-500 truncate">{user?.email || 'admin@thirumala.com'}</p>
          </div>
          <button
            onClick={() => {
              logout();
              navigate('/login');
            }}
            className="p-2 rounded-lg text-slate-400 hover:bg-red-500/10 hover:text-red-400 transition-colors cursor-pointer"
            title="Log Out"
          >
            <LogOut className="h-5 w-5" />
          </button>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
