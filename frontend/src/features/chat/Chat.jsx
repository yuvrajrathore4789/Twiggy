import { useEffect, useRef, useState } from 'react';
import { stream } from '../../api/client.js';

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
        {!messages.length && (
        <>
          <p className="muted">Try “something spicy under ₹300, no peanuts”.</p>
          <div className="row">
          <button className="quiet" onClick={() => send('order my usual')}>My usual</button>
          <button className="quiet" onClick={() => send('suggest something for now')}>Suggest something</button>
        </div>
        </>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`bubble ${m.from}`}>
            {m.tools?.map((t, j) => (
              <details key={j} className="tool">
                <summary>{t.ok === undefined ? '…' : t.ok ? '✓' : '✗'} {t.name}</summary>
                <code>{JSON.stringify(t.args)}</code>
              </details>
            ))}
            {m.text || (busy && i === messages.length - 1 ? 'Thinking…' : '')}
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