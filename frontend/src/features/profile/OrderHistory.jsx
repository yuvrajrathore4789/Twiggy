import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';

export default function OrderHistory({ onReorder }) {
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/orders').then((d) => setOrders(d.orders)).catch((e) => setError(e.message));
  }, []);

  const real = orders.filter((o) => o.status !== 'CANCELLED');
  const spent = real.reduce((sum, o) => sum + o.total, 0);
  const count = {};
  for (const o of real) count[o.restaurantName] = (count[o.restaurantName] || 0) + 1;
  const favourite = Object.keys(count).sort((a, b) => count[b] - count[a])[0] ?? 'None yet';

  async function reorder(order) {
    try {
      setError('');
      await api('/cart', { method: 'DELETE' });
      for (const i of order.items) {
        await api('/cart/items', { method: 'PUT', body: { dishId: i.dishId, qty: i.qty } });
      }
      onReorder();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <>
      <div className="stats">
        <div className="card"><small>Orders</small><b>{real.length}</b></div>
        <div className="card"><small>Spent</small><b>₹{spent}</b></div>
        <div className="card"><small>Favourite</small><b>{favourite}</b></div>
      </div>
      <section className="card">
        <h2>Past orders</h2>
        <p className="muted">Your last 20 orders.</p>
        {error && <p role="alert">{error}</p>}
        {!orders.length && <p className="muted">No orders yet.</p>}
        {orders.map((o) => (
          <div key={o.orderId} className="order">
            <div className="line">
              <span><b>{o.restaurantName}</b><br />
                <small className="muted">{new Date(o.placedAt).toLocaleDateString('en-IN')} · {o.status.replaceAll('_', ' ').toLowerCase()}</small>
              </span>
              <strong>₹{o.total}</strong>
            </div>
            <p className="muted">{o.items.map((i) => `${i.qty} × ${i.name}`).join(', ')}</p>
            <button className="quiet" onClick={() => reorder(o)}>🔁 Reorder</button>
          </div>
        ))}
      </section>
    </>
  );
}