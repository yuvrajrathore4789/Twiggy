import { useState } from 'react';
import { api } from '../../api/client.js';

const DIETS = ['veg', 'jain', 'eggetarian', 'nonveg'];
const ALLERGENS = ['dairy', 'gluten', 'soy', 'peanut', 'tree_nut', 'egg', 'shellfish'];
const name = (a) => a.replace('_', ' ');

export default function FiltersCard({ user, onSave }) {
  const [edit, setEdit] = useState(false);
  const [error, setError] = useState('');

  async function save(e) {
    e.preventDefault();
    const f = new FormData(e.target);
    const body = { diet: f.get('diet'), budget: Number(f.get('budget')), allergens: f.getAll('allergens') };
    try {
      onSave((await api('/profile', { method: 'PUT', body })).user);
      setEdit(false);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section className="card safety">
      <div className="line">
        <h2>🛡️ Your food filters</h2>
        <button className="link" onClick={() => setEdit(!edit)}>{edit ? 'Close' : 'Edit'}</button>
      </div>
      {!edit ? (
        <div className="row">
          {[user.diet, `₹${user.budget} budget`, ...user.allergens.map((a) => `no ${name(a)}`)]
            .map((t) => <span key={t} className="pill">{t}</span>)}
        </div>
      ) : (
        <form onSubmit={save}>
          <label>Diet<select name="diet" defaultValue={user.diet}>{DIETS.map((d) => <option key={d}>{d}</option>)}</select></label>
          <label>Budget (₹)<input name="budget" type="number" min="1" defaultValue={user.budget} /></label>
          <fieldset>
            <legend>Allergies</legend>
            {ALLERGENS.map((a) => (
              <label key={a} className="choice">
                <input type="checkbox" name="allergens" value={a} defaultChecked={user.allergens.includes(a)} />
                {name(a)}
              </label>
            ))}
          </fieldset>
          <button>Save filters</button>
          {error && <p role="alert">{error}</p>}
        </form>
      )}
    </section>
  );
}