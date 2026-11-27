import { useState, useEffect, useCallback } from 'react';
import { api } from './api/apiClient';
import ProductManager from './components/ProductManager';
import OrderManager from './components/OrderManager';
import './App.css';

export default function App() {
  const [products, setProducts] = useState([]);
  const [allProducts, setAllProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [notification, setNotification] = useState(null);

  const notify = useCallback((type, message) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 4000);
  }, []);

  const refreshData = useCallback(async () => {
    try {
      const [filteredProducts, fullCatalog, filteredOrders] = await Promise.all([
        api.getProducts(searchQuery),
        api.getProducts(''),
        api.getOrders(statusFilter),
      ]);
      setProducts(filteredProducts);
      setAllProducts(fullCatalog);
      setOrders(filteredOrders);
    } catch (err) {
      notify('error', `Failed to load data: ${err.message}`);
    }
  }, [searchQuery, statusFilter, notify]);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  return (
    <div className="container">
      <header className="app-header">
        <h1>Inventory & Order Management System</h1>
        <p>Manage product catalog, stock levels, and customer orders in real time</p>
      </header>

      {notification && (
        <div className={`alert alert-${notification.type}`}>
          {notification.message}
        </div>
      )}

      <main className="main-grid">
        <ProductManager
          products={products}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onDataChange={refreshData}
          onNotify={notify}
        />

        <OrderManager
          products={allProducts}
          orders={orders}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          onDataChange={refreshData}
          onNotify={notify}
        />
      </main>
    </div>
  );
}
