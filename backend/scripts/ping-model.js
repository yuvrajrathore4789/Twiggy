import 'dotenv/config';
import { getModel } from '../src/modules/agent/model.js';

for (let i = 0; i < 3; i += 1) {
  const started = Date.now();
  await getModel().invoke('Reply with the single word: ok');
  console.log(`${Date.now() - started} ms`);
}