import { useState } from 'react';
import { api } from '../../api/client.js';

const CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'];
const DIETS = ['veg', 'jain', 'eggetarian', 'nonveg'];
const ALLERGENS = ['dairy', 'gluten', 'soy', 'peanut', 'tree_nut', 'egg', 'shellfish'];

export default function ProfileForm({ user, onSave }) {
  const [note, setNote] = useState('');
  const [token, setToken] = useState('');

  async function save(e) {
    e.preventDefault();
    const f = new FormData(e.target);
    const body = {
      diet: f.get('diet'), city: f.get('city'), address: f.get('address'),
      budget: Number(f.get('budget')), allergens: f.getAll('allergens'),
    };
    try {
      onSave((await api('/profile', { method: 'PUT', body })).user);
      setNote('Saved');
    } catch (err) {
      setNote(err.message);
    }
  }

  return (
    <section className="card narrow">
      <form onSubmit={save}>
        <h2>Profile</h2>
        <label>Diet<select name="diet" defaultValue={user.diet}>{DIETS.map((d) => <option key={d}>{d}</option>)}</select></label>
        <label>City<select name="city" defaultValue={user.city}>{CITIES.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label>Address<input name="address" defaultValue={user.address} /></label>
        <label>Usual budget (₹)<input name="budget" type="number" min="1" defaultValue={user.budget} /></label>
        <fieldset>
          <legend>Allergies</legend>
          {ALLERGENS.map((a) => (
            <label key={a} className="check">
              <input type="checkbox" name="allergens" value={a} defaultChecked={user.allergens.includes(a)} />
              {a.replace('_', ' ')}
            </label>
          ))}
        </fieldset>
        <button>Save</button>
        {note && <p role="status">{note}</p>}
      </form>
      <h2>Connect another assistant</h2>
      <p className="muted">A new token replaces the old one.</p>
      <button onClick={async () => setToken((await api('/auth/mcp-token', { method: 'POST' })).token)}>
        Create MCP token
      </button>
      {token && <p>Copy it now, it is shown once: <code>{token}</code></p>}
    </section>
  );
}