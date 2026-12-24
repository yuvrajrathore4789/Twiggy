import { useEffect, useRef, useState } from 'react';
import { stream } from '../../api/client.js';
import DishCards, { toGroups } from './DishCards.jsx';

const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;

export default function Chat({ messages, setMessages, onTurnEnd }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [voice, setVoice] = useState(false);
  const [threadId] = useState(() => crypto.randomUUID());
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
          patch((m) => ({ ...m, tools: [...m.tools, { name: data.name, args: data.args }] }));
        } else if (event === 'tool_end') {
          if (data.data) {
            const groups = toGroups(data.data);
            if (groups.length) patch((m) => ({ ...m, groups }));
          }
          patch((m) => {
            const i = m.tools.findIndex((t) => t.name === data.name && t.ok === undefined);
            return { ...m, tools: m.tools.map((t, j) => (j === i ? { ...t, ok: data.ok } : t)) };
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
      <div className="turn"><span className="bot">🤖</span><div className="bubble">Hi, I’m Genie, your AI food assistant.</div></div>
        {!messages.length && (
          <>
            <div className="turn"><span className="bot">🤖</span><div className="bubble">Try one of these ideas, or type something else.</div></div>
            <div className="ideas">
              {['Show me spicy dishes under ₹300', 'Suggest something for now', 'Order my usual', 'Get me a light lunch'].map((s) => (
                <button key={s} onClick={() => send(s)}>{s}</button>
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
      <div className="row">
         <button className="quiet" disabled={busy} onClick={() => send('preview my order')}>🧾 Checkout</button>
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