import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';

export default function GroupPage() {
  const [code, setCode] = useState(() => new URLSearchParams(location.search).get('group'));
  const [places, setPlaces] = useState([]);
  const [group, setGroup] = useState(null);
  const [review, setReview] = useState(null);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [copied, setCopied] = useState(false);
  const [sort, setSort] = useState('none');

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
  const post = (path, body) => run(async () => {
    setReview(null);
    setGroup(await api(`/group/${code}/${path}`, { method: 'POST', body }));
  });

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
  if (!group) return <p>{error || 'Loading…'} {error && <a href="/">Start over</a>}</p>;

    const people = [...new Set(group.items.map((i) => i.by))];
  const menu = group.menu
    .filter((d) => d.name.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (sort === 'price' ? a.price - b.price : sort === 'spice' ? b.spiceLevel - a.spiceLevel : 0));
  const reviewOrder = () => run(async () => {
    setGroup(await api(`/group/${code}/lock`, { method: 'POST', body: { locked: true } }));
    setReview(await api(`/group/${code}/preview`, { method: 'POST', body: { confirmHighValue: Boolean(review) } }));
  });

  return (
    <div className="connect">
      <h1>👥 {group.restaurant}</h1>
      <button className="quiet" onClick={() => navigator.clipboard.writeText(location.href).then(() => setCopied(true))}>
        {copied ? '✓ Link copied' : 'Copy invite link'}
      </button>
      {error && <p role="alert">{error}</p>}
      {group.orderId && <p>✓ Order placed. The host can track it in Orders.</p>}
      {group.locked && !group.orderId && <p>🔒 The group is locked while the host checks out.</p>}

      <section className="card">
        <h2>Split the bill</h2>
        {!people.length && <p className="muted">Nothing added yet. Share the link with friends.</p>}
        {people.map((name) => {
          const theirs = group.items.filter((i) => i.by === name);
          return (
            <div key={name}>
              <div className="line">
                <b>{name} {theirs[0].ready && '✅'}</b>
                <b>₹{theirs.reduce((s, i) => s + i.price * i.qty, 0)}</b>
              </div>
              {theirs.map((i) => <p key={i.dishId} className="muted">{i.qty} × {i.name}</p>)}
            </div>
          );
        })}
      </section>

      {!group.orderId && !group.locked && (
        <section className="card">
          <h2>Add your dishes</h2>
          <p className="muted">Only dishes safe for your diet and allergies.</p>
          <div className="two">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search dishes" aria-label="Search dishes" />
            <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort dishes">
              <option value="none">Menu order</option>
              <option value="price">Price: low to high</option>
              <option value="spice">Spiciest first</option>
            </select>
          </div>
          {menu.map((d) => (
            <div key={d.id} className="line">
              <span>{d.name} · ₹{d.price} {'🌶️'.repeat(d.spiceLevel >= 4 ? 1 : 0)}</span>
              <span className="row">
                <button className="quiet" aria-label={`One less ${d.name}`} disabled={!mine(d.id)} onClick={() => setQty(d.id, mine(d.id) - 1)}>−</button>
                {mine(d.id)}
                <button className="quiet" aria-label={`One more ${d.name}`} onClick={() => setQty(d.id, mine(d.id) + 1)}>+</button>
              </span>
            </div>
          ))}
        </section>
      )}

      {!group.orderId && (
        <div className="groupbar">
          <b>Total ₹{group.total}</b>
          <span className="row">
            {!group.isHost && group.items.some((i) => i.mine) && (
              <button onClick={() => post('ready', { ready: !group.iAmReady })}>{group.iAmReady ? '✅ Done' : 'I’m done'}</button>
            )}
            {group.isHost && group.locked && <button className="quiet" onClick={() => post('lock', { locked: false })}>Unlock</button>}
            {group.isHost && group.items.length > 0 && (
              review?.confirmationId
                ? <button onClick={place}>Confirm · ₹{review.total}</button>
                : <button onClick={reviewOrder}>{review ? 'Above ₹2000. Continue?' : 'Lock and review'}</button>
            )}
          </span>
        </div>
      )}
    </div>
  );
}