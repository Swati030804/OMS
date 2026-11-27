import { useState, useMemo } from 'react';
import { api } from '../api/apiClient';

const STATUS_OPTIONS = ['Pending', 'Processing', 'Completed', 'Cancelled'];

export default function OrderManager({
  products,
  orders,
  statusFilter,
  onStatusFilterChange,
  onDataChange,
  onNotify,
}) {
  const [selectedProductId, setSelectedProductId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  const selectedProduct = useMemo(
    () => products.find((p) => p._id === selectedProductId) || null,
    [products, selectedProductId]
  );

  const calculatedTotal = useMemo(() => {
    if (!selectedProduct || !quantity || quantity < 1) return 0;
    return (selectedProduct.price * Number(quantity)).toFixed(2);
  }, [selectedProduct, quantity]);

  const exceedsStock = selectedProduct && Number(quantity) > selectedProduct.stock;

  const handleCreateOrder = async (e) => {
    e.preventDefault();
    if (!selectedProduct) {
      return onNotify('error', 'Please select a product.');
    }
    if (exceedsStock) {
      return onNotify(
        'error',
        `Cannot order ${quantity} units. Only ${selectedProduct.stock} in stock.`
      );
    }

    setSubmitting(true);
    try {
      await api.createOrder({
        productId: selectedProductId,
        quantity: Number(quantity),
      });
      onNotify('success', 'Order placed and stock updated.');
      setQuantity(1);
      await onDataChange();
    } catch (err) {
      onNotify('error', err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (orderId, newStatus) => {
    try {
      await api.updateOrderStatus(orderId, newStatus);
      onNotify(
        'success',
        newStatus === 'Cancelled'
          ? 'Order cancelled and stock restored.'
          : `Order status updated to ${newStatus}.`
      );
      await onDataChange();
    } catch (err) {
      onNotify('error', err.message);
    }
  };

  return (
    <section className="card">
      <h2>2. Order Management</h2>

      <form onSubmit={handleCreateOrder} className="grid-form">
        <select
          value={selectedProductId}
          onChange={(e) => setSelectedProductId(e.target.value)}
          required
        >
          <option value="">-- Select a Product --</option>
          {products.map((p) => (
            <option key={p._id} value={p._id} disabled={p.stock === 0}>
              [{p.productId}] {p.name} — ${p.price.toFixed(2)} ({p.stock} in stock)
            </option>
          ))}
        </select>

        <input
          type="number"
          min="1"
          step="1"
          max={selectedProduct ? selectedProduct.stock : undefined}
          placeholder="Quantity"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          required
        />

        <div className="total-display">
          Total Amount: <strong>${calculatedTotal}</strong>
          {exceedsStock && (
            <span className="inline-warning"> (Exceeds available stock!)</span>
          )}
        </div>

        <button
          type="submit"
          className="btn-primary"
          disabled={submitting || !selectedProductId || exceedsStock}
        >
          Create Order
        </button>
      </form>

      <div className="toolbar">
        <label htmlFor="status-filter">Filter Orders by Status: </label>
        <select
          id="status-filter"
          value={statusFilter}
          onChange={(e) => onStatusFilterChange(e.target.value)}
        >
          <option value="All">All Statuses</option>
          {STATUS_OPTIONS.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
      </div>

      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>Order ID</th>
              <th>Product</th>
              <th>Unit Price</th>
              <th>Qty</th>
              <th>Total Amount</th>
              <th>Status</th>
              <th>Update Status</th>
            </tr>
          </thead>
          <tbody>
            {orders.length === 0 ? (
              <tr>
                <td colSpan="7" className="empty-state">
                  No orders found for this filter.
                </td>
              </tr>
            ) : (
              orders.map((order) => (
                <tr key={order._id}>
                  <td>
                    <code>#{order._id.slice(-6).toUpperCase()}</code>
                  </td>
                  <td>
                    {order.productSnapshot.name}{' '}
                    <small>({order.productSnapshot.productId})</small>
                  </td>
                  <td>${Number(order.productSnapshot.unitPrice).toFixed(2)}</td>
                  <td>{order.quantity}</td>
                  <td>
                    <strong>${Number(order.totalAmount).toFixed(2)}</strong>
                  </td>
                  <td>
                    <span className={`status-pill status-${order.status.toLowerCase()}`}>
                      {order.status}
                    </span>
                  </td>
                  <td>
                    <select
                      value={order.status}
                      disabled={order.status === 'Cancelled'}
                      onChange={(e) => handleStatusChange(order._id, e.target.value)}
                    >
                      {STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
