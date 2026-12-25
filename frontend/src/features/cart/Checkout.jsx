import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import AddressBook from './AddressBook.jsx';

const METHODS = [
  { id: 'cod', icon: '💵', name: 'Cash on delivery', hint: 'Pay when your food arrives', options: [] },
  { id: 'upi', icon: '📱', name: 'UPI', hint: 'Pay with a UPI app', options: ['demo@upi'] },
  { id: 'card', icon: '💳', name: 'Credit or debit card', hint: 'Demo test card', options: ['Demo card •••• 4242'] },
  { id: 'bank', icon: '🏦', name: 'Net banking', hint: 'Choose a bank', options: ['Demo Bank A', 'Demo Bank B', 'Demo Bank C'] },
];




export default function Checkout({ user, onSave, onDone }) {
  const [cart, setCart] = useState(null);
  const [address, setAddress] = useState('');
  const [confirmBig, setConfirmBig] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pay, setPay] = useState('cod');
  const [choice, setChoice] = useState('');

  useEffect(() => {
    api('/cart').then(setCart).catch((e) => setError(e.message));
  }, []);

  async function run(task) {
    setBusy(true);
    setError('');
    try {
      await task();
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }

  const setQty = (dishId, qty) => run(async () => {
    setConfirmBig(false);
    setCart(await api('/cart/items', { method: 'PUT', body: { dishId, qty } }));
  });



  // The address is saved first, so the confirmation covers it
  const place = () => run(async () => {
    onSave((await api('/profile', { method: 'PUT', body: { address } })).user);
    const preview = await api('/orders/preview', { method: 'POST', body: { confirmHighValue: confirmBig } });
    if (preview.needsHighValueConfirmation) return setConfirmBig(true);
    if (preview.total !== cart.total) {
      setCart(await api('/cart'));
      throw new Error('Prices changed. Please check the bill again.');
    }
    await api('/orders', { method: 'POST', body: { confirmationId: preview.confirmationId } });
    onDone();
  });

  if (!cart) return <main><p>{error || 'Loading your cart…'}</p></main>;
  if (!cart.items.length) {
    return (
      <main className="empty">
        <b>🛒</b>
        <p>Your cart is empty.</p>
        <button onClick={onDone}>Back to chat</button>
      </main>
    );
  }

  return (
    <main className="checkout">
      <div>
        <AddressBook user={user} onChange={setAddress} />
        <section className="card">
          <h2>💳 Payment method</h2>
          <p className="muted">Demo checkout: no money is taken.</p>
          {METHODS.map((m) => (
            <div key={m.id} className={pay === m.id ? 'pay on' : 'pay'}>
              <label>
                <input type="radio" name="pay" checked={pay === m.id}
                  onChange={() => { setPay(m.id); setChoice(m.options[0] ?? ''); }} />
                <span className="pay-icon" aria-hidden="true">{m.icon}</span>
                <span><b>{m.name}</b><small>{m.hint}</small></span>
              </label>
              {pay === m.id && m.options.length > 0 && (
                <div className="row">
                  {m.options.map((o) => (
                    <button type="button" key={o} className={choice === o ? 'chip on' : 'chip'} onClick={() => setChoice(o)}>{o}</button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </section>
      </div>

      <section className="card">
        <h2>{cart.restaurant.name}</h2>
        <p className="muted">Arrives in about {cart.etaMin} min</p>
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
        <div className="bill">
          <div className="line"><span>Item total</span><span>₹{cart.total}</span></div>
          <div className="line"><span>Delivery fee</span><span>Free</span></div>
          <div className="line"><strong>To pay</strong><strong>₹{cart.total}</strong></div>
        </div>
        {[...cart.problems, ...cart.warnings, error].filter(Boolean).map((w) => <p key={w} role="alert">{w}</p>)}
                <button className="wide" disabled={busy || !address || cart.problems.length > 0} onClick={place}>
          {busy
            ? 'Processing…'
            : confirmBig
              ? `Above ₹2000. Tap again to place ₹${cart.total}`
              : `${pay === 'cod' ? 'Place order' : 'Pay (demo) and order'} · ₹${cart.total}`}
        </button>
        <button className="link wide" onClick={onDone}>Add more items</button>
      </section>
    </main>
  );
}