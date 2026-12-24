import { useState } from 'react';
import { api } from '../../api/client.js';
import ThemeToggle from '../../components/ThemeToggle.jsx';

const CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'];
const DIETS = [['veg', '🥦', 'Veg'], ['jain', '🌿', 'Jain'], ['eggetarian', '🥚', 'Eggetarian'], ['nonveg', '🍗', 'Non-veg']];
const ALLERGENS = ['dairy', 'gluten', 'soy', 'peanut', 'tree_nut', 'egg', 'shellfish'];

export default function AuthForm({ onLogin }) {
  const [isNew, setIsNew] = useState(false);
  const [step, setStep] = useState(1);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const switchTo = (signup) => { setIsNew(signup); setStep(1); setError(''); };

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (isNew && step === 1) return setStep(2);
    const f = new FormData(e.target);
    const body = { email: f.get('email'), password: f.get('password') };
    if (isNew) {
      Object.assign(body, {
        diet: f.get('diet'), city: f.get('city'), address: f.get('address'),
        budget: Number(f.get('budget')), allergens: f.getAll('allergens'),
      });
    }
    setBusy(true);
    try {
      const { user } = await api(`/auth/${isNew ? 'register' : 'login'}`, { method: 'POST', body });
      onLogin(user);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="au">
      <div className="au-top">
        <span className="brand">Twiggy Genie</span>
        <ThemeToggle />
      </div>
      <div className={isNew ? 'au-body signup' : 'au-body'}>
        {!isNew && (
          <section>
            <h1>Food ordering,<br /><em>just by asking.</em></h1>
            <p className="muted">Say what you want. Genie checks your diet and allergies, and orders only after you say yes.</p>
                        <ul className="au-points">
              <li>🛡️ Allergy checks</li>
              <li>✅ You confirm every order</li>
              <li>🛵 Live tracking</li>
            </ul>
            <div className="au-demo" aria-label="Example conversation">
              <div className="au-head"><span className="bot">🤖</span><b>Genie</b><small>Example</small></div>
              <p className="me">Something spicy under ₹300, no peanuts</p>
              <p>Here’s a match with no peanuts:</p>
              <div className="au-dish">
                <span aria-hidden="true">🍛</span>
                <div><b>Spicy veg rice</b><small>Spice 4/5, about 30 min</small></div>
                <strong>₹249</strong>
              </div>
              <p className="me">Yes, order it</p>
              <p>Done! I’ll keep you posted on delivery.</p>
            </div>
          </section>
        )}

        <form className="au-card" onSubmit={submit}>
          {isNew ? (
            <>
              <div className="steps" aria-hidden="true"><i className="on" /><i className={step === 2 ? 'on' : ''} /></div>
              <div>
                <h2>{step === 1 ? 'Create your account' : 'How do you eat?'}</h2>
                <p className="muted">Step {step} of 2{step === 2 && '. Genie checks this on every dish.'}</p>
              </div>
            </>
          ) : (
            <h2>Welcome back</h2>
          )}

          <div className="stepbox" hidden={step !== 1}>
            <label>Email<input name="email" type="email" autoComplete="email" placeholder="you@example.com" required /></label>
            <label>Password
              <span className="au-pass">
                <input name="password" type={show ? 'text' : 'password'} minLength={isNew ? 8 : 1}
                  autoComplete={isNew ? 'new-password' : 'current-password'} required />
                <button type="button" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button>
              </span>
            </label>
          </div>

          {isNew && (
            <div className="stepbox" hidden={step !== 2}>
              <fieldset className="diets">
                <legend>Diet</legend>
                {DIETS.map(([value, icon, name]) => (
                  <label key={value} className="choice">
                    <input type="radio" name="diet" value={value} defaultChecked={value === 'veg'} />
                    <b>{icon}</b>{name}
                  </label>
                ))}
              </fieldset>
              <fieldset>
                <legend>Any allergies?</legend>
                {ALLERGENS.map((a) => (
                  <label key={a} className="choice"><input type="checkbox" name="allergens" value={a} />{a.replace('_', ' ')}</label>
                ))}
              </fieldset>
              <div className="two">
                <label>City<select name="city">{CITIES.map((c) => <option key={c}>{c}</option>)}</select></label>
                <label>Usual budget (₹)<input name="budget" type="number" min="1" defaultValue="500" /></label>
              </div>
              <label>Delivery address<input name="address" placeholder="Flat, street, area" /></label>
            </div>
          )}

          {error && <p role="alert">{error}</p>}
          <button className="wide" disabled={busy}>
            {busy ? 'Please wait…' : !isNew ? 'Log in' : step === 1 ? 'Continue' : 'Create account'}
          </button>
          {step === 2 && <button type="button" className="link" onClick={() => { setStep(1); setError(''); }}>← Back</button>}
          <p className="switch muted">
            {isNew ? 'Already have an account?' : 'New here?'}
            <button type="button" className="link" onClick={() => switchTo(!isNew)}>{isNew ? 'Log in' : 'Sign up'}</button>
          </p>
        </form>
      </div>
    </div>
  );
}