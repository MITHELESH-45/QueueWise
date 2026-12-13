import { readEnv } from './config/env.js';
import {
  connectDatabase,
  disconnectDatabase,
  initializeDatabase,
} from './config/db.js';
import { createApp } from './app.js';

async function startServer() {
  const config = readEnv();

  await connectDatabase(config.MONGODB_URI);
  await initializeDatabase();

  const app = createApp(config);

  const server = app.listen(config.PORT, () => {
    console.info(`QueueWise server listening on port ${config.PORT} (${config.NODE_ENV})`);
  });

  let isShuttingDown = false;

  async function shutdown(signal) {
    if (isShuttingDown) {
      return;
    }
    isShuttingDown = true;

    console.info(`Received ${signal}. Shutting down gracefully...`);

    server.close(async (closeErr) => {
      if (closeErr) {
        console.error('Error closing HTTP server');
        process.exit(1);
      }

      try {
        await disconnectDatabase();
        process.exit(0);
      } catch (err) {
        console.error(err.message);
        process.exit(1);
      }
    });
  }

  server.on('error', async () => {
    console.error(`Failed to bind HTTP server on port ${config.PORT}`);
    await disconnectDatabase().catch(() => {});
    process.exit(1);
  });

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
