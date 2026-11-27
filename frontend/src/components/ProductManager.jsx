import { useState } from 'react';
import { api } from '../api/apiClient';

const EMPTY_FORM = { productId: '', name: '', price: '', stock: '' };

export default function ProductManager({
  products,
  searchQuery,
  onSearchChange,
  onDataChange,
  onNotify,
}) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        productId: form.productId.trim(),
        name: form.name.trim(),
        price: Number(form.price),
        stock: Number(form.stock),
      };

      if (editingId) {
        await api.updateProduct(editingId, payload);
        onNotify('success', 'Product updated successfully.');
      } else {
        await api.createProduct(payload);
        onNotify('success', 'Product added to inventory.');
      }

      setForm(EMPTY_FORM);
      setEditingId(null);
      await onDataChange();
    } catch (err) {
      onNotify('error', err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (product) => {
    setEditingId(product._id);
    setForm({
      productId: product.productId,
      name: product.name,
      price: product.price,
      stock: product.stock,
    });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Delete product "${name}"?`)) return;
    try {
      await api.deleteProduct(id);
      onNotify('success', 'Product deleted.');
      await onDataChange();
    } catch (err) {
      onNotify('error', err.message);
    }
  };

  return (
    <section className="card">
      <h2>1. Product Management</h2>

      <form onSubmit={handleSubmit} className="grid-form">
        <input
          type="text"
          placeholder="Product ID (e.g. PRD-101)"
          value={form.productId}
          onChange={(e) => setForm({ ...form, productId: e.target.value })}
          required
        />
        <input
          type="text"
          placeholder="Product Name"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          required
        />
        <input
          type="number"
          step="0.01"
          min="0"
          placeholder="Price ($)"
          value={form.price}
          onChange={(e) => setForm({ ...form, price: e.target.value })}
          required
        />
        <input
          type="number"
          step="1"
          min="0"
          placeholder="Available Stock"
          value={form.stock}
          onChange={(e) => setForm({ ...form, stock: e.target.value })}
          required
        />
        <div className="form-actions">
          <button type="submit" className="btn-primary" disabled={submitting}>
            {editingId ? 'Update Product' : 'Add Product'}
          </button>
          {editingId && (
            <button type="button" className="btn-secondary" onClick={handleCancelEdit}>
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="toolbar">
        <input
          type="search"
          placeholder="Search products by Name or Product ID..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          className="search-input"
        />
      </div>

      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>Product ID</th>
              <th>Name</th>
              <th>Price</th>
              <th>Available Stock</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {products.length === 0 ? (
              <tr>
                <td colSpan="5" className="empty-state">
                  No products found.
                </td>
              </tr>
            ) : (
              products.map((prod) => (
                <tr key={prod._id}>
                  <td>
                    <code>{prod.productId}</code>
                  </td>
                  <td>{prod.name}</td>
                  <td>${Number(prod.price).toFixed(2)}</td>
                  <td>
                    <span className={`badge ${prod.stock === 0 ? 'badge-danger' : 'badge-ok'}`}>
                      {prod.stock} units
                    </span>
                  </td>
                  <td className="action-cell">
                    <button className="btn-small" onClick={() => handleEdit(prod)}>
                      Edit
                    </button>
                    <button
                      className="btn-small btn-danger"
                      onClick={() => handleDelete(prod._id, prod.name)}
                    >
                      Delete
                    </button>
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
