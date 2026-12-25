import { useState } from 'react';
import { api } from '../../api/client.js';
import OrderHistory from './OrderHistory.jsx';
import AddressBook from '../cart/AddressBook.jsx';

const CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'];
const DIETS = [['veg', '🥦 Veg'], ['jain', '🌿 Jain'], ['eggetarian', '🥚 Eggetarian'], ['nonveg', '🍗 Non-veg']];
const ALLERGENS = ['dairy', 'gluten', 'soy', 'peanut', 'tree_nut', 'egg', 'shellfish'];
const noop = () => {};

export default function ProfileForm({ user, onSave, onReorder }) {
  const [note, setNote] = useState('');

  async function save(e) {
    e.preventDefault();
    const f = new FormData(e.target);
    const body = {
      diet: f.get('diet'), city: f.get('city'),
      budget: Number(f.get('budget')), allergens: f.getAll('allergens'),
    };
    try {
      onSave((await api('/profile', { method: 'PUT', body })).user);
      setNote('✓ Saved');
    } catch (err) {
      setNote(err.message);
    }
  }

  return (
    <div className="profile">
      <div className="col"><OrderHistory onReorder={onReorder} /></div>
      <div className="col">
        <form className="card" onSubmit={save} onChange={() => setNote('')}>
          <div className="who">
            <span>{user.email[0].toUpperCase()}</span>
            <div><h2>Your profile</h2><small className="muted">{user.email}</small></div>
          </div>
          <label>Diet
            <select name="diet" defaultValue={user.diet}>{DIETS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>
          </label>
          <fieldset>
            <legend>Allergies</legend>
            {ALLERGENS.map((a) => (
              <label key={a} className="choice">
                <input type="checkbox" name="allergens" value={a} defaultChecked={user.allergens.includes(a)} />
                {a.replace('_', ' ')}
              </label>
            ))}
          </fieldset>
          <div className="two">
            <label>City<select name="city" defaultValue={user.city}>{CITIES.map((c) => <option key={c}>{c}</option>)}</select></label>
            <label>Budget (₹)<input name="budget" type="number" min="1" defaultValue={user.budget} /></label>
          </div>
          <button>Save changes</button>
          {note && <p role="status">{note}</p>}
        </form>
        <AddressBook user={user} onChange={noop} />
      </div>
    </div>
  );
}