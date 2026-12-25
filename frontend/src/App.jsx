import { useEffect, useState } from 'react';
import { refresh, logout } from './api/client.js';
import AuthForm from './features/auth/AuthForm.jsx';
import Home from './features/chat/Home.jsx';
import ProfileForm from './features/profile/ProfileForm.jsx';
import ThemeToggle from './components/ThemeToggle.jsx';
import Checkout from './features/cart/Checkout.jsx';
import ConnectPage from './features/connect/ConnectPage.jsx';
import GroupPage from './features/group/GroupPage.jsx';

export default function App() {
  const [user, setUser] = useState(undefined); // undefined = still checking
  const [page, setPage] = useState(() => (location.search.includes('group=') ? 'group' : 'chat'));

  useEffect(() => {
    refresh().then(({ res, data }) => setUser(res.ok ? data.user : null)).catch(() => setUser(null));
  }, []);

  if (user === undefined) return <main>Loading…</main>;
  if (!user) return <AuthForm onLogin={setUser} />;

  return (
    <>
      <header>
        <span className="brand">Twiggy Genie</span>
        <nav className="row">
          <ThemeToggle />
          <button className="quiet" onClick={() => setPage('connect')}>🔌 Connect Claude</button>

          <button className="quiet" onClick={() => setPage(page === 'chat' ? 'profile' : 'chat')}>
            {page === 'chat' ? 'Profile' : 'Back to chat'}
          </button>
          <button className="quiet" onClick={async () => { await logout(); setPage('chat'); setUser(null); }}>
            Log out
          </button>
          <button className="quiet" onClick={() => setPage('group')}>👥 Group order</button>
        </nav>
      </header>
      {page === 'profile' && (
  <main><ProfileForm user={user} onSave={setUser} onReorder={() => setPage('checkout')} /></main>
)}
      {page === 'connect' && <main><ConnectPage /></main>}
      {page === 'checkout' && <Checkout user={user} onSave={setUser} onDone={() => setPage('chat')} />}
      <Home key={user.id} user={user} page={page} onSave={setUser} onCheckout={() => setPage('checkout')} />
      {page === 'group' && <main><GroupPage /></main>}
    </>
  );
}