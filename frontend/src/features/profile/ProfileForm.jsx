import { useState } from 'react';
import { api } from '../../api/client.js';

const CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'];
const DIETS = [['veg', '🥦', 'Veg'], ['jain', '🌿', 'Jain'], ['eggetarian', '🥚', 'Eggetarian'], ['nonveg', '🍗', 'Non-veg']];
const ALLERGENS = ['dairy', 'gluten', 'soy', 'peanut', 'tree_nut', 'egg', 'shellfish'];
const MCP_URL = import.meta.env.DEV ? 'http://localhost:4000/mcp' : `${window.location.origin}/mcp`;

export default function ProfileForm({ user, onSave }) {
  const [note, setNote] = useState('');
  const [token, setToken] = useState('');
  const [show, setShow] = useState(false);
  const [copied, setCopied] = useState(false);

  async function save(e) {
    e.preventDefault();
    const f = new FormData(e.target);
    const body = {
      diet: f.get('diet'), city: f.get('city'), address: f.get('address'),
      budget: Number(f.get('budget')), allergens: f.getAll('allergens'),
    };
    try {
      onSave((await api('/profile', { method: 'PUT', body })).user);
      setNote('✓ Profile saved');
    } catch (err) {
      setNote(err.message);
    }
  }

  async function createToken() {
    try {
      setToken((await api('/auth/mcp-token', { method: 'POST' })).token);
      setShow(false);
      setCopied(false);
    } catch (err) {
      setNote(err.message);
    }
  }

  async function copy() {
    await navigator.clipboard.writeText(token);
    setCopied(true);
  }

  return (
    <div className="profile">
      <form className="card" onSubmit={save} onChange={() => setNote('')}>
        <div className="who">
          <span>{user.email[0].toUpperCase()}</span>
          <div><h2>Your profile</h2><p className="muted">{user.email}</p></div>
        </div>

        <fieldset className="diets">
          <legend>Diet</legend>
          {DIETS.map(([value, icon, name]) => (
            <label key={value} className="choice">
              <input type="radio" name="diet" value={value} defaultChecked={user.diet === value} />
              <b>{icon}</b>{name}
            </label>
          ))}
        </fieldset>

        <fieldset>
          <legend>Allergies (tap to select)</legend>
          {ALLERGENS.map((a) => (
            <label key={a} className="choice pillbox">
              <input type="checkbox" name="allergens" value={a} defaultChecked={user.allergens.includes(a)} />
              {a.replace('_', ' ')}
            </label>
          ))}
        </fieldset>

        <div className="two">
          <label>City<select name="city" defaultValue={user.city}>{CITIES.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label>Usual budget (₹)<input name="budget" type="number" min="1" defaultValue={user.budget} /></label>
        </div>
        <label>Delivery address<input name="address" defaultValue={user.address} placeholder="Flat, street, area" /></label>

        <button>Save changes</button>
        {note && <p role="status">{note}</p>}
      </form>

      <section className="card">
        <h2>🔌 Connect an AI assistant</h2>
        <p className="muted">Order from Claude Desktop, Cursor or MCP Inspector using this account.</p>
        <p>Server address<br /><code>{MCP_URL}</code></p>
        {token && (
          <div className="tokenbox">
            <code>{show ? token : 'tw_••••••••••••••••'}</code>
            <div className="row">
              <button onClick={copy}>{copied ? '✓ Copied' : 'Copy token'}</button>
              <button className="quiet" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button>
            </div>
            <p className="muted">Keep it private. You can’t view it again after leaving this page.</p>
          </div>
        )}
        <button className={token ? 'quiet wide' : 'wide'} onClick={createToken}>
          {token ? 'Replace token' : 'Create access token'}
        </button>
        <p className="muted">A new token stops the old one working.</p>
      </section>
    </div>
  );
}