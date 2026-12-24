import { useCallback, useEffect, useState } from 'react';
import { refresh, logout } from './api/client.js';
import AuthForm from './features/auth/AuthForm.jsx';
import Chat from './features/chat/chat.jsx';
import CartPanel from './features/cart/Cartpanel.jsx';
import Orders from './features/orders/Orders.jsx';
import ProfileForm from './features/profile/ProfileForm.jsx';

export default function App() {
  const [user, setUser] = useState(undefined); // undefined = still checking
  const [page, setPage] = useState('chat');
  const [messages, setMessages] = useState([]);
  const [version, setVersion] = useState(0); // bump to reload cart and orders
  const [view, setView] = useState('chat'); // phone and tablet tabs

  useEffect(() => {
    refresh().then(({ res, data }) => setUser(res.ok ? data.user : null)).catch(() => setUser(null));
  }, []);

  const addUpdate = useCallback((text) => setMessages((all) => [...all, { from: 'genie', text }]), []);

  if (user === undefined) return <main className="narrow">Loading…</main>;
  //if (!user) return <main className="narrow"><AuthForm onLogin={setUser} /></main>;
  if (!user) return <AuthForm onLogin={setUser} />;

  return (
    <>
      <header>
        <span className="brand">Twiggy Genie</span>
        <nav className="row">
          <button className="quiet" onClick={() => setPage(page === 'chat' ? 'profile' : 'chat')}>
            {page === 'chat' ? 'Profile' : 'Back to chat'}
          </button>
          <button className="quiet" onClick={async () => { await logout(); setUser(null); setMessages([]); setPage('chat'); }}>
            Log out
          </button>
        </nav>
      </header>
      {page === 'profile' && <main><ProfileForm user={user} onSave={setUser} /></main>}
      {/* Chat stays mounted, so visiting the profile keeps the conversation */}
      <main className="layout" data-view={view} hidden={page !== 'chat'}>
        <Chat messages={messages} setMessages={setMessages} onTurnEnd={() => setVersion((v) => v + 1)} />
        <aside>
          <section className="card safety">
            <h2>🛡️ Your food filters</h2>
            <p className="muted">Checked on every dish.</p>
            <div className="row">
              {[user.diet, `₹${user.budget} budget`, ...user.allergens.map((a) => `no ${a.replace('_', ' ')}`)]
                .map((t) => <span key={t} className="pill">{t}</span>)}
            </div>
          </section>
          <CartPanel version={`${version}-${page}`} onOrdered={() => setVersion((v) => v + 1)} />
          <Orders version={version} onUpdate={addUpdate} />
        </aside>
        <nav className="tabs">
          {['chat', 'cart'].map((t) => (
            <button key={t} className={view === t ? '' : 'quiet'} onClick={() => setView(t)}>
              {t === 'chat' ? 'Chat' : 'Cart and orders'}
            </button>
          ))}
        </nav>
      </main>
    </>
  );
}