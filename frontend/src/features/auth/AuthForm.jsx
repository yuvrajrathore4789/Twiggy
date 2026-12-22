import { useState } from 'react';
import { api } from '../../api/client.js';

const CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'];
const DIETS = ['veg', 'jain', 'eggetarian', 'nonveg'];
const ALLERGENS = ['dairy', 'gluten', 'soy', 'peanut', 'tree_nut', 'egg', 'shellfish'];

export default function AuthForm({ onLogin }) {
  const [isNew, setIsNew] = useState(false);
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    const f = new FormData(e.target);
    const body = { email: f.get('email'), password: f.get('password') };
    if (isNew) {
      Object.assign(body, {
        diet: f.get('diet'), city: f.get('city'), address: f.get('address'),
        budget: Number(f.get('budget')), allergens: f.getAll('allergens'),
      });
    }
    try {
      const { user } = await api(`/auth/${isNew ? 'register' : 'login'}`, { method: 'POST', body });
      onLogin(user);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <form onSubmit={submit}>
      <h1>{isNew ? 'Create your account' : 'Log in to Twiggy Genie'}</h1>
      <label>Email<input name="email" type="email" required /></label>
      <label>Password<input name="password" type="password" minLength={isNew ? 8 : 1} required /></label>
      {isNew && (
        <>
          <label>Diet<select name="diet">{DIETS.map((d) => <option key={d}>{d}</option>)}</select></label>
          <label>City<select name="city">{CITIES.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label>Address<input name="address" /></label>
          <label>Usual budget (₹)<input name="budget" type="number" min="1" defaultValue="500" /></label>
          <fieldset>
            <legend>Allergies</legend>
            {ALLERGENS.map((a) => (
              <label key={a} className="check"><input type="checkbox" name="allergens" value={a} />{a.replace('_', ' ')}</label>
            ))}
          </fieldset>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <button>{isNew ? 'Create account' : 'Log in'}</button>
      <button type="button" className="link" onClick={() => { setIsNew(!isNew); setError(''); }}>
        {isNew ? 'I already have an account' : 'Create an account'}
      </button>
    </form>
  );
}
