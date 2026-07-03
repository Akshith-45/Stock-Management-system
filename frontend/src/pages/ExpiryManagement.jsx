import React, { useState, useEffect } from 'react';
import axiosInstance from '../utils/axiosInstance';
import { Calendar, ShieldAlert, Sparkles, Check, Info } from 'lucide-react';

const ExpiryManagement = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const response = await axiosInstance.get('/products');
      if (response.data.success) {
        setProducts(response.data.products);
      }
    } catch (error) {
      console.error('Failed to fetch products for expiry checks:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  // Filter products by expiry windows
  const expired = products.filter(p => p.remainingDaysExp <= 0);
  const expiring7 = products.filter(p => p.remainingDaysExp > 0 && p.remainingDaysExp <= 7);
  const expiring15 = products.filter(p => p.remainingDaysExp > 7 && p.remainingDaysExp <= 15);
  const expiring30 = products.filter(p => p.remainingDaysExp > 15 && p.remainingDaysExp <= 30);
  const safe = products.filter(p => p.remainingDaysExp > 30);

  const expirySections = [
    { title: 'Expired Products', list: expired, color: 'text-red-400 border-red-500/20 bg-red-500/5', dotColor: 'bg-red-500' },
    { title: 'Expiring in 7 Days', list: expiring7, color: 'text-orange-400 border-orange-500/20 bg-orange-500/5', dotColor: 'bg-orange-500' },
    { title: 'Expiring in 15 Days', list: expiring15, color: 'text-amber-400 border-amber-500/20 bg-amber-500/5', dotColor: 'bg-amber-500' },
    { title: 'Expiring in 30 Days', list: expiring30, color: 'text-yellow-400 border-yellow-500/20 bg-yellow-500/5', dotColor: 'bg-yellow-500' },
  ];

  return (
    <div className="flex-1 p-6 space-y-6 overflow-y-auto">
      
      {/* Title */}
      <div>
        <h2 className="text-2xl font-bold text-slate-100 font-sans">Expiry Monitor</h2>
        <p className="text-slate-400 text-xs mt-1">Trace batch shelf-lives and configure warnings before products expire.</p>
      </div>

      {/* Grid summary */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="glass-card rounded-2xl p-5 border border-red-500/10 bg-red-500/5 text-center">
          <span className="text-[10px] text-slate-500 font-semibold block uppercase">Expired</span>
          <span className="text-2xl font-extrabold text-red-400 mt-1 block">{expired.length}</span>
        </div>
        <div className="glass-card rounded-2xl p-5 border border-orange-500/10 bg-orange-500/5 text-center">
          <span className="text-[10px] text-slate-500 font-semibold block uppercase">Expiring ≤ 7 Days</span>
          <span className="text-2xl font-extrabold text-orange-400 mt-1 block">{expiring7.length}</span>
        </div>
        <div className="glass-card rounded-2xl p-5 border border-amber-500/10 bg-amber-500/5 text-center">
          <span className="text-[10px] text-slate-500 font-semibold block uppercase">Expiring ≤ 15 Days</span>
          <span className="text-2xl font-extrabold text-amber-400 mt-1 block">{expiring15.length}</span>
        </div>
        <div className="glass-card rounded-2xl p-5 border border-emerald-500/10 bg-emerald-500/5 text-center">
          <span className="text-[10px] text-slate-500 font-semibold block uppercase">Safe (30+ Days)</span>
          <span className="text-2xl font-extrabold text-emerald-400 mt-1 block">{safe.length}</span>
        </div>
      </div>

      {loading ? (
        <div className="p-12 text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-indigo-500 mx-auto"></div>
          <p className="text-slate-500 text-xs mt-3">Analyzing shelves...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {expirySections.map((sect, idx) => (
            <div key={idx} className={`glass-card rounded-2xl border p-6 flex flex-col ${sect.color}`}>
              <div className="flex items-center justify-between pb-3 border-b border-slate-800/80">
                <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wider flex items-center space-x-2">
                  <span className={`h-2.5 w-2.5 rounded-full ${sect.dotColor}`}></span>
                  <span>{sect.title}</span>
                </h3>
                <span className="text-xs bg-slate-900 border border-slate-800 text-slate-400 font-semibold px-2 py-0.5 rounded-lg">
                  {sect.list.length} products
                </span>
              </div>

              <div className="flex-1 mt-4 space-y-3 overflow-y-auto max-h-72 pr-1">
                {sect.list.length === 0 ? (
                  <div className="h-full py-8 flex flex-col items-center justify-center text-center">
                    <Check className="h-6 w-6 text-emerald-400 mb-1" />
                    <p className="text-slate-500 text-[10px]">No products in this window</p>
                  </div>
                ) : (
                  sect.list.map((prod) => (
                    <div 
                      key={prod.id} 
                      className="p-3 bg-slate-900/60 border border-slate-850 rounded-xl flex items-center justify-between hover:border-slate-700 transition-colors"
                    >
                      <div>
                        <span className="text-[10px] text-slate-500 uppercase font-semibold">{prod.brand}</span>
                        <h4 className="text-xs font-bold text-slate-200">{prod.name}</h4>
                        <span className="text-[9px] text-slate-400 block mt-0.5">
                          Exp: {new Date(prod.expiry_date).toLocaleDateString()}
                        </span>
                      </div>
                      <div className="text-right text-xs">
                        <span className="font-semibold block text-slate-300">{prod.current_stock} units</span>
                        <span className={`text-[10px] block mt-0.5 ${prod.remainingDaysExp <= 0 ? 'text-red-400 font-semibold' : 'text-slate-500'}`}>
                          {prod.remainingDaysExp <= 0 
                            ? 'EXPIRED' 
                            : `${prod.remainingDaysExp} days remaining`
                          }
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Safety Section */}
      <div className="glass-card rounded-2xl border border-slate-800 p-6 flex items-start space-x-4 bg-slate-950/20">
        <div className="p-3 bg-indigo-500/10 text-indigo-400 rounded-xl border border-indigo-500/20 shadow-lg shadow-indigo-500/5 shrink-0">
          <Info className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <h4 className="text-sm font-bold text-slate-200">How Expiry Management Works</h4>
          <p className="text-xs text-slate-400 leading-relaxed max-w-2xl">
            The application dynamically monitors the manufacturing and expiry date records. The system will automatically place products in the respective columns as they age, and trigger alarms in the Notification Center as well as the navbar indicator badge when dates hit the 30-day window.
          </p>
        </div>
      </div>

    </div>
  );
};

export default ExpiryManagement;
