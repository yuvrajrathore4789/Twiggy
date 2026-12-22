import { useEffect, useState } from 'react';
import { api, refresh, logout } from './api/client.js';
import AuthForm from './features/auth/AuthForm.jsx';

export default function App() {
  const [user, setUser] = useState(undefined); // undefined = still checking
  const [token, setToken] = useState('');

  useEffect(() => {
    refresh().then(({ res, data }) => setUser(res.ok ? data.user : null)).catch(() => setUser(null));
  }, []);

  if (user === undefined) return <main>Loading…</main>;
  if (!user) return <main><AuthForm onLogin={setUser} /></main>;

  return (
    <main>
      <h1>Hi, {user.email}</h1>
      <p>{user.diet}, {user.city}, budget ₹{user.budget}</p>
      <button onClick={async () => setToken((await api('/auth/mcp-token', { method: 'POST' })).token)}>
        Create MCP token
      </button>
      {token && <p>Copy it now, it is shown once: <code>{token}</code></p>}
      <button className="link" onClick={async () => { await logout(); setUser(null); setToken(''); }}>Log out</button>
    </main>
  );
}
