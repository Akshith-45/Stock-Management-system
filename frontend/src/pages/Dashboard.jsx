import React, { useState, useEffect } from 'react';
import axiosInstance from '../utils/axiosInstance';
import {
  Package,
  Layers,
  AlertTriangle,
  CalendarDays,
  CalendarX,
  Users,
  TrendingUp,
  Target,
  Bell,
  Clock,
  Check,
  Wallet
} from 'lucide-react';

const Dashboard = () => {
  const [kpis, setKpis] = useState({
    totalProducts: 0,
    totalAvailableStock: 0,
    lowStockProducts: 0,
    expiring30: 0,
    expired: 0,
    totalCustomers: 0,
    productsSoldToday: 0,
    expectedSalesThisWeek: 0
  });
  const [recentActivities, setRecentActivities] = useState([]);
  const [latestPendingCustomers, setLatestPendingCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchDashboardData = async () => {
    try {
      const response = await axiosInstance.get('/dashboard');
      if (response.data.success) {
        setKpis(response.data.kpis);
        setRecentActivities(response.data.recentActivities);
        setLatestPendingCustomers(response.data.latestPendingCustomers || []);
      }
    } catch (err) {
      console.error(err);
      setError('Could not load dashboard statistics. Check connection settings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const kpiCards = [
    { title: 'Total Products', value: kpis.totalProducts, icon: Package, color: 'text-blue-400', bg: 'bg-blue-500/10 border-blue-500/20' },
    { title: 'Total Available Stock', value: kpis.totalAvailableStock, icon: Layers, color: 'text-indigo-400', bg: 'bg-indigo-500/10 border-indigo-500/20' },
    { title: 'Low Stock Products', value: kpis.lowStockProducts, icon: AlertTriangle, color: 'text-amber-400', bg: 'bg-amber-500/10 border-amber-500/20', warning: kpis.lowStockProducts > 0 },
    { title: 'Expiring In 30 Days', value: kpis.expiring30, icon: CalendarDays, color: 'text-orange-400', bg: 'bg-orange-500/10 border-orange-500/20', warning: kpis.expiring30 > 0 },
    { title: 'Expired Products', value: kpis.expired, icon: CalendarX, color: 'text-red-400', bg: 'bg-red-500/10 border-red-500/20', danger: kpis.expired > 0 },
    { title: 'Total Customers', value: kpis.totalCustomers, icon: Users, color: 'text-teal-400', bg: 'bg-teal-500/10 border-teal-500/20' },
    { title: 'Products Sold Today', value: kpis.productsSoldToday, icon: TrendingUp, color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20' },
    { title: 'Expected Sales (Week)', value: `${kpis.expectedSalesThisWeek} units`, icon: Target, color: 'text-pink-400', bg: 'bg-pink-500/10 border-pink-500/20' },
  ];

  const getActivityIcon = (type) => {
    switch (type) {
      case 'product_add':
        return <Package className="h-4 w-4 text-blue-400" />;
      case 'product_edit':
        return <Package className="h-4 w-4 text-purple-400" />;
      case 'stock_update':
        return <Layers className="h-4 w-4 text-indigo-400" />;
      case 'sale':
        return <TrendingUp className="h-4 w-4 text-emerald-400" />;
      case 'customer_add':
        return <Users className="h-4 w-4 text-teal-400" />;
      case 'payment':
        return <Wallet className="h-4 w-4 text-emerald-400" />;
      default:
        return <Clock className="h-4 w-4 text-slate-400" />;
    }
  };

  const formatActivityTime = (timestamp) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    return date.toLocaleDateString();
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 bg-slate-900/20">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-indigo-500"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex-1 p-6 flex items-center justify-center">
        <div className="glass-card rounded-2xl p-6 border-red-500/20 text-center max-w-sm">
          <AlertTriangle className="h-10 w-10 text-red-400 mx-auto mb-4" />
          <h3 className="text-lg font-bold text-slate-200">Connection Error</h3>
          <p className="text-slate-400 text-xs mt-2">{error}</p>
          <button 
            onClick={fetchDashboardData}
            className="mt-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg px-4 py-2 text-xs font-semibold"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 p-6 space-y-8 overflow-y-auto">
      {/* Title */}
      <div>
        <h2 className="text-2xl font-bold text-slate-100">Business Overview</h2>
        <p className="text-slate-400 text-xs mt-1">Real-time performance indicators and distribution metrics.</p>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {kpiCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <div
              key={idx}
              className={`glass-card rounded-2xl p-6 border flex items-center justify-between transition-all duration-300 hover:scale-[1.02] ${card.bg} ${
                card.danger ? 'ring-1 ring-red-500/30' : card.warning ? 'ring-1 ring-amber-500/30' : ''
              }`}
            >
              <div className="space-y-1">
                <span className="text-slate-400 text-xs font-medium block">{card.title}</span>
                <span className="text-2xl font-bold text-slate-100 block">{card.value}</span>
              </div>
              <div className={`p-3.5 rounded-xl bg-slate-950/40 ${card.color}`}>
                <Icon className="h-5 w-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Financial Collections Cards Grid */}
      <div className="space-y-4">
        <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wider flex items-center space-x-2">
          <Wallet className="h-4 w-4 text-emerald-400" />
          <span>Financial Collections Overview</span>
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="glass-card rounded-xl p-4 border border-rose-500/10 bg-rose-500/5">
            <span className="text-[10px] font-bold text-rose-455 block uppercase tracking-wider">Total Outstanding</span>
            <span className="text-lg font-bold text-rose-400 block mt-1">
              ₹{parseFloat(kpis.outstandingAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
            <span className="text-[9px] text-slate-500 block mt-1">{kpis.pendingCustomers || 0} pending accounts</span>
          </div>

          <div className="glass-card rounded-xl p-4 border border-emerald-500/10 bg-emerald-500/5">
            <span className="text-[10px] font-bold text-emerald-455 block uppercase tracking-wider">Today's Collections</span>
            <span className="text-lg font-bold text-emerald-400 block mt-1">
              ₹{parseFloat(kpis.todayCollections || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
          </div>

          <div className="glass-card rounded-xl p-4 border border-amber-500/10 bg-amber-500/5">
            <span className="text-[10px] font-bold text-amber-455 block uppercase tracking-wider">Today's Due</span>
            <span className="text-lg font-bold text-amber-400 block mt-1">
              ₹{parseFloat(kpis.todayDue || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
          </div>

          <div className="glass-card rounded-xl p-4 border border-red-500/10 bg-red-500/5">
            <span className="text-[10px] font-bold text-red-455 block uppercase tracking-wider">Overdue Balance</span>
            <span className="text-lg font-bold text-red-400 block mt-1">
              ₹{parseFloat(kpis.overdueAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
          </div>

          <div className="glass-card rounded-xl p-4 border border-slate-800/80 bg-slate-900/10 flex flex-col justify-center">
            <span className="text-[10px] font-bold text-slate-500 block uppercase tracking-wider">Pending Accounts</span>
            <span className="text-lg font-bold text-slate-200 block mt-1">
              {kpis.pendingCustomers || 0}
            </span>
          </div>
        </div>
      </div>

      {/* Activities, Collections & Notifications Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Recent Activities Section */}
        <div className="glass-card rounded-2xl border border-slate-800/80 p-6 flex flex-col min-h-[380px]">
          <div className="flex items-center justify-between pb-4 border-b border-slate-800">
            <h3 className="text-md font-bold text-slate-100 flex items-center space-x-2">
              <Clock className="h-4 w-4 text-indigo-400" />
              <span>Recent Activity Log</span>
            </h3>
            <span className="text-[10px] text-slate-500">Auto-updating</span>
          </div>

          <div className="flex-1 mt-4 space-y-4 overflow-y-auto max-h-[300px]">
            {recentActivities.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-12">
                <Clock className="h-10 w-10 text-slate-700 mb-2 opacity-50" />
                <p className="text-slate-500 text-xs">No recent actions recorded</p>
              </div>
            ) : (
              recentActivities.map((act, index) => (
                <div key={index} className="flex items-start space-x-3 p-2 rounded-xl hover:bg-slate-900/30 transition-colors">
                  <div className="p-2 rounded-lg bg-slate-900 border border-slate-800 shrink-0">
                    {getActivityIcon(act.type)}
                  </div>
                  <div className="flex-1 space-y-0.5 min-w-0">
                    <p className="text-xs text-slate-300 font-medium leading-relaxed break-words">{act.description}</p>
                    <span className="text-[10px] text-slate-500 block">{formatActivityTime(act.timestamp)}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Pending Collections Feed */}
        <div className="glass-card rounded-2xl border border-slate-800/80 p-6 flex flex-col min-h-[380px]">
          <div className="flex items-center justify-between pb-4 border-b border-slate-800">
            <h3 className="text-md font-bold text-slate-100 flex items-center space-x-2">
              <Wallet className="h-4 w-4 text-rose-400" />
              <span>Pending Collections</span>
            </h3>
            <span className="text-[10px] text-slate-500">Top 5 latest</span>
          </div>

          <div className="flex-1 mt-4 space-y-3 overflow-y-auto max-h-[300px]">
            {latestPendingCustomers.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-12">
                <Check className="h-10 w-10 text-emerald-500 mb-2 opacity-50" />
                <p className="text-slate-500 text-xs">All dues cleared!</p>
              </div>
            ) : (
              latestPendingCustomers.map((item, idx) => (
                <div key={idx} className="p-3 rounded-xl bg-slate-900/30 border border-slate-850 hover:bg-slate-900/50 transition-colors flex flex-col space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-200 truncate max-w-[120px]" title={item.shop_name}>
                      {item.shop_name}
                    </span>
                    <span className="text-xs font-semibold text-rose-400">
                      ₹{parseFloat(item.due_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-500">
                    <span className="truncate max-w-[120px]">{item.product_name}</span>
                    <span>Due: {new Date(item.payment_due_date).toLocaleDateString()}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Info/Warning Panel */}
        <div className="glass-card rounded-2xl border border-slate-800/80 p-6 flex flex-col min-h-[380px]">
          <div className="pb-4 border-b border-slate-800">
            <h3 className="text-md font-bold text-slate-100 flex items-center space-x-2">
              <Bell className="h-4 w-4 text-indigo-400" />
              <span>System Notifications</span>
            </h3>
          </div>

          <div className="flex-1 mt-4 space-y-3 overflow-y-auto max-h-[300px]">
            {/* Direct alerts */}
            {kpis.expired > 0 && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs leading-relaxed flex items-start space-x-3">
                <AlertTriangle className="h-5 w-5 shrink-0" />
                <div>
                  <span className="font-bold">EXPIRED ITEMS WARNING</span>
                  <p className="mt-1 text-slate-350">There are {kpis.expired} products expired in the inventory. Check the Expiry Monitor.</p>
                </div>
              </div>
            )}
            
            {kpis.lowStockProducts > 0 && (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs leading-relaxed flex items-start space-x-3">
                <AlertTriangle className="h-5 w-5 shrink-0" />
                <div>
                  <span className="font-bold">LOW STOCK WARNING</span>
                  <p className="mt-1 text-slate-355">There are {kpis.lowStockProducts} products below minimum stock thresholds.</p>
                </div>
              </div>
            )}

            {kpis.expired === 0 && kpis.lowStockProducts === 0 && (
              <div className="h-full flex flex-col items-center justify-center text-center py-12">
                <div className="p-3 bg-emerald-500/10 text-emerald-400 rounded-full border border-emerald-500/25 mb-3 shadow-lg shadow-emerald-500/5">
                  <Check className="h-6 w-6" />
                </div>
                <h4 className="text-slate-200 text-xs font-bold">All Systems Safe</h4>
                <p className="text-slate-500 text-[10px] mt-1 px-4">No low stock items or expired stocks detected currently.</p>
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};

export default Dashboard;
