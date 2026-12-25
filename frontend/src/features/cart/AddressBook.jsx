import { useEffect, useState } from 'react';

const CITY = {
  Bengaluru: /bangalore|bengaluru/i, Mumbai: /mumbai/i, Delhi: /delhi/i,
  Hyderabad: /hyderabad|ranga ?reddy|medchal/i, Chennai: /chennai/i, Pune: /pune/i,
};
const EMPTY = { label: 'Home', house: '', street: '', area: '', landmark: '', pin: '', city: '', state: '' };
const text = (a) => [a.house, a.street, a.area, a.landmark, a.city, a.state, a.pin].filter(Boolean).join(', ');

export default function AddressBook({ user, onChange }) {
  const key = `addr2:${user.id}`;
  const [list, setList] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(key)) || [];
    } catch {
      return [];
    }
  });
  const [selected, setSelected] = useState(() => list[0]?.id);
  const [form, setForm] = useState(() => (list.length ? null : EMPTY));
  const [note, setNote] = useState('');

  const serves = (a) => CITY[user.city].test(a.city);
  const current = list.find((a) => a.id === selected && serves(a));

  useEffect(() => {
    onChange(current && !form ? text(current) : '');
  }, [current, form, onChange]);

  // PIN code to city and state. The fields stay editable if the lookup fails.
  const pin = form?.pin;
  useEffect(() => {
    if (!/^\d{6}$/.test(pin || '')) return;
    const stop = new AbortController();
    setNote('Looking up PIN code…');
    fetch(`https://api.postalpincode.in/pincode/${pin}`, { signal: stop.signal })
      .then((r) => r.json())
      .then(([data]) => {
        const office = data.PostOffice?.[0];
        if (!office) return setNote('PIN code not found. Please check it.');
        setForm((f) => f && { ...f, city: office.District, state: office.State, area: f.area || office.Name });
        setNote(`${office.District}, ${office.State}`);
      })
      .catch((e) => {
        if (e.name !== 'AbortError') setNote('Lookup unavailable. Type the city and state.');
      });
    return () => stop.abort();
  }, [pin]);

  function store(next) {
    setList(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // storage blocked: addresses last for this visit only
    }
  }

  function save(e) {
    e.preventDefault();
    if (!serves(form)) return setNote(`We can only deliver to ${user.city} for this account.`);
    const item = { ...form, id: form.id || crypto.randomUUID() };
    store(form.id ? list.map((a) => (a.id === form.id ? item : a)) : [...list, item]);
    setSelected(item.id);
    setForm(null);
    setNote('');
  }

  const field = (name, label, max, extra) => (
    <label>{label}
      <input value={form[name]} maxLength={max} required={name !== 'landmark'}
        onChange={(e) => setForm({ ...form, [name]: e.target.value })} {...extra} />
    </label>
  );

  return (
    <section className="card">
      <h2>📍 Delivery address</h2>
      {!form && list.map((a) => (
        <div key={a.id} className={current?.id === a.id ? 'addr on' : 'addr'}>
          <label>
            <input type="radio" name="addr" disabled={!serves(a)} checked={current?.id === a.id} onChange={() => setSelected(a.id)} />
            <span><b>{a.label}</b><small>{text(a)}</small>{!serves(a) && <small>Outside {user.city}</small>}</span>
          </label>
          <div className="row">
            <button type="button" className="link" onClick={() => { setForm(a); setNote(''); }}>Edit</button>
            <button type="button" className="link" onClick={() => store(list.filter((x) => x.id !== a.id))}>Delete</button>
          </div>
        </div>
      ))}
      {!form && <button type="button" className="quiet wide" onClick={() => { setForm(EMPTY); setNote(''); }}>＋ Add new address</button>}

      {form && (
        <form onSubmit={save} className="addr-form">
          <div className="row">
            {['Home', 'Work', 'Other'].map((l) => (
              <button type="button" key={l} className={form.label === l ? 'chip on' : 'chip'} onClick={() => setForm({ ...form, label: l })}>{l}</button>
            ))}
          </div>
          {field('pin', 'PIN code', 6, { inputMode: 'numeric', pattern: '\\d{6}', placeholder: '560001' })}
          {note && <p role="status" className="muted">{note}</p>}
          <div className="two">{field('city', 'City', 28)}{field('state', 'State', 25)}</div>
          {field('house', 'House / flat number', 30)}
          {field('street', 'Street / road', 40)}
          {field('area', 'Area / locality', 30)}
          {field('landmark', 'Landmark (optional)', 25)}
          <button>Save address</button>
          {list.length > 0 && <button type="button" className="link" onClick={() => { setForm(null); setNote(''); }}>Cancel</button>}
        </form>
      )}
    </section>
  );
}