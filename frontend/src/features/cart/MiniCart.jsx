import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';

export default function MiniCart({ version, onOpen }) {
  const [cart, setCart] = useState(null);

  useEffect(() => {
    api('/cart').then(setCart).catch(() => setCart(null));
  }, [version]);

  const count = cart?.items.reduce((n, i) => n + i.qty, 0) ?? 0;

  return (
    <section className="card">
      <h2>Your cart</h2>
      {!count ? (
        <p className="muted">Empty. Ask Genie for something tasty.</p>
      ) : (
        <>
          <p className="muted">{cart.restaurant.name}</p>
          {cart.items.map((i) => (
            <div key={i.dishId} className="line"><span>{i.qty} × {i.name}</span><span>₹{i.lineTotal}</span></div>
          ))}
          <button className="wide" onClick={onOpen}>View cart · ₹{cart.total}</button>
        </>
      )}
    </section>
  );
}