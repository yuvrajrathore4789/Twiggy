import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api/client.js';

export default function CartPanel({ version, onOrdered }) {
  const [cart, setCart] = useState(null);
  const [review, setReview] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api('/cart').then(setCart).catch((e) => setError(e.message)), []);
  useEffect(() => { setError(''); setReview(null); load(); }, [load, version]);

  async function run(task) {
    setBusy(true);
    setError('');
    try {
      await task();
    } catch (e) {
      setError(e.message);
      setReview(null);
    }
    setBusy(false);
  }

  const setQty = (dishId, qty) => run(async () => {
    setReview(null);
    setCart(await api('/cart/items', { method: 'PUT', body: { dishId, qty } }));
  });

  const checkout = (confirmHighValue = false) => run(async () => {
    setReview(await api('/orders/preview', { method: 'POST', body: { confirmHighValue } }));
  });

  const place = () => run(async () => {
    await api('/orders', { method: 'POST', body: { confirmationId: review.confirmationId } });
    setReview(null);
    await load();
    onOrdered();
  });

  return (
    <section className="card">
      <h2>Your cart</h2>
      {!cart?.items.length && (
        <div className="empty muted">
          <b aria-hidden="true">🛒</b>
          <p>Your cart is empty.<br />Ask Genie for something tasty.</p>
        </div>
      )}
      {cart?.items.length > 0 && (
        <>
          <p className="muted">{cart.restaurant.name}, about {cart.etaMin} min</p>
          {cart.items.map((i) => (
            <div key={i.dishId} className="line">
              <span>{i.name}</span>
              <span className="row">
                <button className="quiet" disabled={busy} aria-label={`One less ${i.name}`} onClick={() => setQty(i.dishId, i.qty - 1)}>−</button>
                {i.qty}
                <button className="quiet" disabled={busy} aria-label={`One more ${i.name}`} onClick={() => setQty(i.dishId, i.qty + 1)}>+</button>
                ₹{i.lineTotal}
              </span>
            </div>
          ))}
          <p className="line"><strong>Total</strong><strong>₹{cart.total}</strong></p>
          {[...cart.problems, ...cart.warnings].map((w) => <p key={w} role="alert">{w}</p>)}

          {!review && <button className="wide" disabled={busy} onClick={() => checkout()}>Checkout</button>}
          {review?.needsHighValueConfirmation && (
            <button className="wide" disabled={busy} onClick={() => checkout(true)}>This is above ₹2000. Continue?</button>
          )}
          {review?.confirmationId && (
            <>
              <p className="muted">Delivering to {review.address || 'your saved city'}. Check the items, then confirm.</p>
              <button className="wide" disabled={busy} onClick={place}>Place order · ₹{review.total}</button>
              <button className="link wide" onClick={() => setReview(null)}>Not yet</button>
            </>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}