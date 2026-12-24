import { useEffect, useState } from 'react';
import { api, stream } from '../../api/client.js';

const label = (s) => s.replaceAll('_', ' ').toLowerCase();
const STEPS = ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'];

// Live status over server-sent events; each change is also posted into the chat
export default function Orders({ version, onUpdate }) {
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState('');
  

  useEffect(() => {
    const stop = new AbortController();
    const seen = new Map();
    const run = async () => {
      while (!stop.signal.aborted) {
        try {
          await stream('/orders/stream', { signal: stop.signal }, (_, data) => {
            for (const o of data.orders) {
              const before = seen.get(o.orderId);
              if (before && before !== o.status) onUpdate(`${o.restaurantName}: order is now ${label(o.status)}.`);
              seen.set(o.orderId, o.status);
            }
            setError('');
            setOrders(data.orders.slice(0, 3));
          });
        } catch {
          // dropped connection: try again below
        }
        await new Promise((r) => setTimeout(r, 3000));
      }
    };
    run();
    return () => stop.abort();
  }, [version, onUpdate]);

  async function cancel(id) {
    try {
      setError('');
      await api(`/orders/${id}/cancel`, { method: 'POST' });
    } catch (e) {
      setError(e.message);
    }
  }

  if (!orders.length) return null;
  return (
    <section className="card">
      <h2>Orders</h2>
      {orders.map((o) => (
        <div key={o.orderId} className="order">
          <div className="line">
            <span>{o.restaurantName}, ₹{o.total}<br /><small className="muted">{label(o.status)}</small></span>
            {['PLACED', 'ACCEPTED'].includes(o.status) && (
              <button className="quiet" onClick={() => cancel(o.orderId)}>Cancel</button>
            )}
          </div>
          <div className="bar"><i style={{ width: `${(STEPS.indexOf(o.status) + 1) * 20}%` }} /></div>
        </div>
      ))}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}