import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api/client.js';

export default function CartPanel({ version }) {
  const [cart, setCart] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => api('/cart').then(setCart).catch((e) => setError(e.message)), []);
  useEffect(() => { setError(''); load(); }, [load, version]);

  async function setQty(dishId, qty) {
    try {
      setError('');
      setCart(await api('/cart/items', { method: 'PUT', body: { dishId, qty } }));
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <section className="card">
      <h2>Cart</h2>
      {!cart?.items.length && <p className="muted">Your cart is empty.</p>}
      {cart?.items.length > 0 && (
        <>
          <p className="muted">{cart.restaurant.name}, about {cart.etaMin} min</p>
          {cart.items.map((i) => (
            <div key={i.dishId} className="line">
              <span>{i.name}</span>
              <span className="row">
                <button className="quiet" aria-label={`One less ${i.name}`} onClick={() => setQty(i.dishId, i.qty - 1)}>−</button>
                {i.qty}
                <button className="quiet" aria-label={`One more ${i.name}`} onClick={() => setQty(i.dishId, i.qty + 1)}>+</button>
                ₹{i.lineTotal}
              </span>
            </div>
          ))}
          <p className="line"><strong>Total</strong><strong>₹{cart.total}</strong></p>
          {[...cart.problems, ...cart.warnings].map((w) => <p key={w} role="alert">{w}</p>)}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}