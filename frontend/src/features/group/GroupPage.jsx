import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';

export default function GroupPage() {
  const [code, setCode] = useState(() => new URLSearchParams(location.search).get('group'));
  const [places, setPlaces] = useState([]);
  const [group, setGroup] = useState(null);
  const [review, setReview] = useState(null);
  const [error, setError] = useState('');

  const run = (task) => { setError(''); task().catch((e) => setError(e.message)); };

  useEffect(() => {
    if (!code) return run(async () => setPlaces((await api('/restaurants')).restaurants));
    const load = () => api(`/group/${code}`).then(setGroup).catch((e) => setError(e.message));
    load();
    const timer = setInterval(load, 4000);
    return () => clearInterval(timer);
  }, [code]);

  const start = (restaurantId) => run(async () => {
    const made = await api('/group', { method: 'POST', body: { restaurantId } });
    history.replaceState(null, '', `?group=${made.code}`);
    setCode(made.code);
  });
  const setQty = (dishId, qty) => run(async () => {
    setReview(null);
    setGroup(await api(`/group/${code}/items`, { method: 'PUT', body: { dishId, qty } }));
  });
  const preview = (confirmHighValue) => run(async () => {
    setReview(await api(`/group/${code}/preview`, { method: 'POST', body: { confirmHighValue } }));
  });
  const place = () => run(async () => {
    await api(`/group/${code}/place`, { method: 'POST', body: { confirmationId: review.confirmationId } });
    setGroup(await api(`/group/${code}`));
  });
  const mine = (dishId) => group.items.find((i) => i.mine && i.dishId === dishId)?.qty ?? 0;

  if (!code) {
    return (
      <div className="connect">
        <h1>👥 Start a group order</h1>
        {places.map((r) => (
          <div key={r.id} className="card line">
            <span><b>{r.name}</b><br /><small className="muted">{r.cuisine} · ★ {r.rating}</small></span>
            <button onClick={() => start(r.id)}>Start</button>
          </div>
        ))}
        {!places.length && <p className="muted">No restaurants are open right now.</p>}
        {error && <p role="alert">{error}</p>}
      </div>
    );
  }
  if (!group) return <p>{error || 'Loading…'}</p>;

  return (
    <div className="connect">
      <h1>👥 {group.restaurant}</h1>
      <button className="quiet" onClick={() => navigator.clipboard.writeText(location.href)}>Copy invite link</button>
      {error && <p role="alert">{error}</p>}
      <section className="card">
        <h2>Group cart · ₹{group.total}</h2>
        {group.items.map((i) => (
          <div key={i.by + i.dishId} className="line"><span>{i.by}: {i.qty} × {i.name}</span><span>₹{i.price * i.qty}</span></div>
        ))}
        {group.orderId && <p>✓ Order placed. The host can track it in Orders.</p>}
        {!group.orderId && group.isHost && group.items.length > 0 && (
          review?.confirmationId
            ? <button className="wide" onClick={place}>Confirm and place · ₹{review.total}</button>
            : <button className="wide" onClick={() => preview(Boolean(review))}>{review ? 'Above ₹2000. Continue?' : 'Review order'}</button>
        )}
      </section>
      {!group.orderId && (
        <section className="card">
          <h2>Add your dishes</h2>
          <p className="muted">Only dishes safe for your diet and allergies.</p>
          {group.menu.map((d) => (
            <div key={d.id} className="line">
              <span>{d.name} · ₹{d.price}</span>
              <span className="row">
                <button className="quiet" aria-label={`One less ${d.name}`} disabled={!mine(d.id)} onClick={() => setQty(d.id, mine(d.id) - 1)}>−</button>
                {mine(d.id)}
                <button className="quiet" aria-label={`One more ${d.name}`} onClick={() => setQty(d.id, mine(d.id) + 1)}>+</button>
              </span>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}