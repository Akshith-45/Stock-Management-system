import React from 'react';
import { BrowserRouter as Router, Routes, Route, Outlet } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Sidebar from './components/Sidebar';
import Navbar from './components/Navbar';

// Page Imports
import Login from './pages/Login';
import DbSetup from './pages/DbSetup';
import Dashboard from './pages/Dashboard';
import ProductManagement from './pages/ProductManagement';
import InventoryManagement from './pages/InventoryManagement';
import CustomerManagement from './pages/CustomerManagement';
import SalesEntry from './pages/SalesEntry';
import ExpiryManagement from './pages/ExpiryManagement';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import BrandManagement from './pages/BrandManagement';
import OutstandingPayments from './pages/OutstandingPayments';
import PublicInvoice from './pages/PublicInvoice';

// Layout wrapper for authenticated dashboard pages
const DashboardLayout = () => {
  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-950 text-slate-100">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden relative">
        <Navbar />
        {/* Main Content viewport */}
        <main className="flex-1 overflow-hidden flex flex-col relative bg-slate-900/30">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          {/* Unprotected Auth / Setup Routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/db-setup" element={<DbSetup />} />
          <Route path="/invoice/public/:token" element={<PublicInvoice />} />
          <Route path="/invoice/:token" element={<PublicInvoice />} />

          {/* Protected Main Application Layout */}
          <Route element={<ProtectedRoute><DashboardLayout /></ProtectedRoute>}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/products" element={<ProductManagement />} />
            <Route path="/brands" element={<BrandManagement />} />
            <Route path="/inventory" element={<InventoryManagement />} />
            <Route path="/customers" element={<CustomerManagement />} />
            <Route path="/sales" element={<SalesEntry />} />
            <Route path="/outstanding" element={<OutstandingPayments />} />
            <Route path="/expiry" element={<ExpiryManagement />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/settings" element={<Settings />} />
          </Route>

          {/* Catch-all Redirect */}
          <Route path="*" element={<Login />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;
