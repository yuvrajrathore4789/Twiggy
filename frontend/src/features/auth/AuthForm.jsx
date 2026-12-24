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
    <div className="auth">
      <section className="hero">
        <span>Twiggy Genie</span>
        <h1>Tell us what you’re craving.</h1>
        <p>Order by chatting. Your diet and allergies are checked on every dish, and nothing is placed until you say yes.</p>
        <div className="collage" aria-hidden="true">
          {['🍛', '🥗', '🍜', '🥘', '🍰', '🥤'].map((e) => <span key={e}>{e}</span>)}
        </div>
      </section>
      <section className="auth-side">
        <form onSubmit={submit}>
          <h2>{isNew ? 'Create your account' : 'Welcome back'}</h2>
          <label>Email<input name="email" type="email" autoComplete="email" required /></label>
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
            {isNew ? 'I already have an account' : 'New here? Create an account'}
          </button>
        </form>
      </section>
    </div>
  );
}
