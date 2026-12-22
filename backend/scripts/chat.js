// Terminal chat for testing: npm run chat (the server must be running)
import { createInterface } from 'node:readline/promises';

const API = `http://localhost:${process.env.PORT || 4000}/api`;
const post = (path, body, token) =>
  fetch(API + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: JSON.stringify(body),
  });

const user = {
  email: `chat-${Date.now()}@test.local`, password: 'password123',
  diet: 'veg', city: 'Bengaluru', allergens: ['peanut'],
};
const { accessToken } = await (await post('/auth/register', user)).json();
const rl = createInterface({ input: process.stdin, output: process.stdout });
console.log('Veg user in Bengaluru, peanut allergy. Session lasts 15 minutes. Ctrl+C to quit.');

for (;;) {
  const message = await rl.question('\nyou> ');
  if (!message.trim()) continue;
  const res = await post('/chat', { message }, accessToken);
  if (!res.ok) {
    console.log((await res.json()).error);
    continue;
  }
  let buffer = '';
  let streamed = false;
  const decoder = new TextDecoder();
  for await (const chunk of res.body) {
    buffer += decoder.decode(chunk, { stream: true });
    const events = buffer.split('\n\n');
    buffer = events.pop();
    for (const e of events) {
      const [first, second] = e.split('\n');
      const event = first.slice(7);
      const data = JSON.parse(second.slice(6));
      if (event === 'token') { process.stdout.write(data.text); streamed = true; }
      else if (event === 'tool_start') console.log(`\n  -> ${data.name} ${JSON.stringify(data.args)}`);
      else if (event === 'tool_end') console.log(`  <- ${data.name} ${data.ok ? 'ok' : 'error'}`);
      else if (event === 'reply') console.log(`\n${data.text}`);
      else if (event === 'error') console.log(data.error);
      else if (event === 'done') console.log(`${streamed ? '\n' : ''}  [${data.ms} ms, ${data.llmCalls} model calls]`);
    }
  }
}