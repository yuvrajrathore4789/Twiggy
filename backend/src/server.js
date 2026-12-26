import { app } from './app.js';
import { env } from './config/env.js';
import { connectDb } from './config/db.js';

// A broken model stream must not take the whole server down
process.on('unhandledRejection', (err) => {
  console.error('Unhandled error:', err.message);
});
await connectDb();
app.listen(env.port, () => console.log(`API on http://localhost:${env.port}`));
