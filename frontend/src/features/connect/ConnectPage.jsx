import { useState } from 'react';
import { api } from '../../api/client.js';

const URL_MCP = import.meta.env.DEV ? 'http://localhost:4000/mcp' : `${window.location.origin}/mcp`;

export default function ConnectPage() {
  const [token, setToken] = useState('');
  const [copied, setCopied] = useState('');
  const [error, setError] = useState('');

  const config = JSON.stringify({
    mcpServers: {
      twiggy: {
        command: 'npx',
        args: ['-y', 'mcp-remote', URL_MCP, '--header', 'Authorization:${AUTH}'],
        env: { AUTH: `Bearer ${token || 'YOUR_TOKEN'}` },
      },
    },
  }, null, 2);

  async function create() {
    try {
      setToken((await api('/auth/mcp-token', { method: 'POST' })).token);
      setCopied('');
    } catch (e) {
      setError(e.message);
    }
  }

  async function copy(name, value) {
    await navigator.clipboard.writeText(value);
    setCopied(name);
  }

  return (
    <div className="connect">
      <h1>🔌 Connect Claude</h1>
      <p className="muted">Order food from Claude Desktop with your Twiggy account.</p>

      <section className="card">
        <h2>1. Create your token</h2>
        <p className="muted">Keep it private. A new token stops the old one working.</p>
        <button onClick={create}>{token ? 'Replace token' : 'Create token'}</button>
        {token && <p>✓ Token created and added to the settings below.</p>}
        {error && <p role="alert">{error}</p>}
      </section>

      <section className="card">
        <h2>2. Add Twiggy to Claude Desktop</h2>
        <p>Open <b>Settings → Developer → Edit Config</b>, paste this and save.</p>
        <pre>{config.replace(token || 'YOUR_TOKEN', token ? 'tw_•••• (hidden)' : 'YOUR_TOKEN')}</pre>
        <button className="quiet" disabled={!token} onClick={() => copy('config', config)}>
          {copied === 'config' ? '✓ Copied' : 'Copy settings'}
        </button>
      </section>

      <section className="card">
        <h2>3. Restart and ask</h2>
        <p>Quit Claude fully, open it again and type: <code>Find me something spicy under ₹300 on Twiggy</code></p>
        <p className="muted">Using Cursor or MCP Inspector? Server address: <code>{URL_MCP}</code>, with your token as the Bearer token.</p>
        <button className="quiet" disabled={!token} onClick={() => copy('token', token)}>
          {copied === 'token' ? '✓ Copied' : 'Copy token only'}
        </button>
      </section>
    </div>
  );
}