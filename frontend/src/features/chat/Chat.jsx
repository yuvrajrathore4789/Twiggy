import { useEffect, useRef, useState } from 'react';
import { stream } from '../../api/client.js';
import DishCards, { toGroups } from './DishCards.jsx';

const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;

const hour = new Date().getHours();
const GREETING = hour < 11 ? 'Good morning' : hour < 16 ? 'Good afternoon' : 'Good evening';
const CARDS = [
  ['🌶️', 'Spicy', 'Show me spicy dishes under ₹300'],
  ['⏰', 'Right now', 'Suggest something for now'],
  ['🔁', 'My usual', 'Order my usual'],
  ['🍛', 'Biryani', 'Show me biryani'],
  ['🥗', 'Light meal', 'Get me a light lunch'],
  ['🍰', 'Dessert', 'Show me something sweet'],
];

export default function Chat({ threadId, messages, setMessages, onTurnEnd }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [voice, setVoice] = useState(false);
  const end = useRef(null);

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' });
  }, [messages]);

  // Changes only the last message, which is the reply being built
  const patch = (change) => setMessages((all) => [...all.slice(0, -1), change(all.at(-1))]);

  async function send(message) {
    if (!message.trim() || busy) return;
    setBusy(true);
    setText('');
    setMessages((all) => [...all, { from: 'you', text: message }, { from: 'genie', text: '', tools: [] }]);
    let reply = '';
    try {
      await stream('/chat', { body: { message, threadId } }, (event, data) => {
        if (event === 'token' || event === 'reply') {
          reply += data.text;
          patch((m) => ({ ...m, text: reply }));
        } else if (event === 'tool_start') {
          patch((m) => ({ ...m, tools: [...m.tools, { name: data.name }] }));
        } else if (event === 'tool_end') {
          const groups = data.data ? toGroups(data.data) : [];
          patch((m) => {
            const i = m.tools.findIndex((t) => t.name === data.name && t.ok === undefined);
            const tools = m.tools.map((t, j) => (j === i ? { ...t, ok: data.ok } : t));
            return { ...m, tools, ...(groups.length && { groups }) };
          });
        } else if (event === 'error') {
          patch((m) => ({ ...m, text: data.error }));
        }
      });
      if (voice && reply) speechSynthesis.speak(new SpeechSynthesisUtterance(reply));
    } catch (err) {
      patch((m) => ({ ...m, text: err.message }));
    } finally {
      setBusy(false);
      onTurnEnd();
    }
  }

  // Speech fills the box; the user still presses Send
  function listen() {
    const rec = new Speech();
    rec.lang = 'en-IN';
    rec.onresult = (e) => setText(e.results[0][0].transcript);
    rec.start();
  }

  const asking = !busy && messages.at(-1)?.text.includes('Reply "yes"');

  return (
    <section className="chat">
      <div className="log" aria-live="polite">
        {!messages.length && (
          <>
            <div className="banner">
              <div>
                <h2>{GREETING}!</h2>
                <p>I’m Genie, your AI food assistant. Tell me what you feel like eating.</p>
              </div>
              <span aria-hidden="true">🍜</span>
            </div>
            <div className="cats">
              {CARDS.map(([icon, title, ask]) => (
                <button key={title} onClick={() => send(ask)}>
                  <b aria-hidden="true">{icon}</b>
                  <strong>{title}</strong>
                  <small>{ask}</small>
                </button>
              ))}
            </div>
          </>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`turn ${m.from}`}>
            {m.from === 'genie' && <span className="bot">🤖</span>}
            <div className="stack">
              <div className={`bubble ${m.from}`}>
                {m.tools?.map((t, j) => (
                  <div key={j} className="tool">{t.ok === undefined ? '…' : t.ok ? '✓' : '✗'} {t.name.replaceAll('_', ' ')}</div>
                ))}
                {m.text || (busy && i === messages.length - 1 ? 'Thinking…' : '')}
              </div>
              {m.groups && <DishCards groups={m.groups} onAdded={onTurnEnd} />}
            </div>
          </div>
        ))}
        <div ref={end} />
      </div>
      {asking && (
        <div className="row">
          <button onClick={() => send('yes')}>Yes</button>
          <button className="quiet" onClick={() => send('no, not yet')}>Not yet</button>
        </div>
      )}
      <form className="row" onSubmit={(e) => { e.preventDefault(); send(text); }}>
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={500}
          placeholder="What would you like to eat?" aria-label="Message" />
        {Speech && <button type="button" className="quiet" onClick={listen}>Speak</button>}
        <button disabled={busy}>Send</button>
      </form>
      <label className="check muted">
        <input type="checkbox" checked={voice} onChange={(e) => setVoice(e.target.checked)} /> Read replies aloud
      </label>
    </section>
  );
}