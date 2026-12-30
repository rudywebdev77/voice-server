import { connectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { createApp } from './app.js';

async function startServer(): Promise<void> {
  await connectDatabase();

  const app = createApp();
  app.listen(env.PORT, () => {
    console.log(`[MediVoice Server] Listening on http://localhost:${env.PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[MediVoice Server] Failed to start:', err);
  process.exit(1);
});
