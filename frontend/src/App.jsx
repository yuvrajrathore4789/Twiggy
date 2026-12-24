import { useEffect, useState } from 'react';
import { refresh, logout } from './api/client.js';
import AuthForm from './features/auth/AuthForm.jsx';
import Home from './features/chat/Home.jsx';
import ProfileForm from './features/profile/ProfileForm.jsx';
import ThemeToggle from './components/ThemeToggle.jsx';

export default function App() {
  const [user, setUser] = useState(undefined); // undefined = still checking
  const [page, setPage] = useState('chat');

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
          <button className="quiet" onClick={() => setPage(page === 'chat' ? 'profile' : 'chat')}>
            {page === 'chat' ? 'Profile' : 'Back to chat'}
          </button>
          <button className="quiet" onClick={async () => { await logout(); setPage('chat'); setUser(null); }}>
            Log out
          </button>
        </nav>
      </header>
      {page === 'profile' && <main><ProfileForm user={user} onSave={setUser} /></main>}
      <Home key={user.id} user={user} page={page} />
    </>
  );
}