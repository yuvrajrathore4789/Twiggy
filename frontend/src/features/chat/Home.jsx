import { useCallback, useEffect, useState } from 'react';
import Chat from './Chat.jsx';
import CartPanel from '../cart/CartPanel.jsx';
import Orders from '../orders/Orders.jsx';

const load = (key) => {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved) {
      saved.messages = saved.messages.map((m) => (m.text ? m : { ...m, text: 'This reply was interrupted.' }));
      return saved;
    }
  } catch {
    // nothing usable saved
  }
  return { threadId: crypto.randomUUID(), messages: [] };
};

// Mounted once per user (key={user.id}), so one account never sees another's chat
export default function Home({ user, page }) {
  const key = `chat:${user.id}`;
  const [chat, setChat] = useState(() => load(key));
  const [version, setVersion] = useState(0);
  const [view, setView] = useState('chat');

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify({ ...chat, messages: chat.messages.slice(-40) }));
    } catch {
      // storage full or blocked: the chat still works
    }
  }, [key, chat]);

  const setMessages = useCallback(
    (change) => setChat((c) => ({ ...c, messages: typeof change === 'function' ? change(c.messages) : change })),
    []
  );
  const addUpdate = useCallback((text) => setMessages((all) => [...all, { from: 'genie', text }]), [setMessages]);
  const reload = () => setVersion((v) => v + 1);
  const filters = [user.diet, `₹${user.budget} budget`, ...user.allergens.map((a) => `no ${a.replace('_', ' ')}`)];

  return (
    <main className="layout" data-view={view} hidden={page !== 'chat'}>
      <Chat key={chat.threadId} threadId={chat.threadId} messages={chat.messages} setMessages={setMessages} onTurnEnd={reload} />
      <aside>
        <button className="quiet wide" onClick={() => setChat({ threadId: crypto.randomUUID(), messages: [] })}>
          ＋ New chat
        </button>
        <section className="card safety">
          <h2>🛡️ Your food filters</h2>
          <div className="row">{filters.map((f) => <span key={f} className="pill">{f}</span>)}</div>
        </section>
        <CartPanel version={`${version}-${page}`} onOrdered={reload} />
        <Orders version={version} onUpdate={addUpdate} />
      </aside>
      <nav className="tabs">
        {[['chat', 'Chat'], ['cart', 'Cart and orders']].map(([id, name]) => (
          <button key={id} className={view === id ? '' : 'quiet'} onClick={() => setView(id)}>{name}</button>
        ))}
      </nav>
    </main>
  );
}