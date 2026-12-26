import http from 'http';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { initSocket } from './config/socket.js';

async function bootstrap() {
  try {
    await connectDB();
    console.log('Connected to PostgreSQL database.');
  } catch (err) {
    console.warn('Warning: Could not connect to PostgreSQL on startup:', err.message);
    console.warn('Make sure PostgreSQL is running and DATABASE_URL is configured in server/.env.');
  }

  const app = createApp();
  const httpServer = http.createServer(app);
  initSocket(httpServer);

  httpServer.listen(env.PORT, () => {
    console.log(`Dadi-Dada Drop API running on http://localhost:${env.PORT}`);
    console.log(`Environment: ${env.NODE_ENV} | Payment Mode: ${env.PAYMENT_MODE.toUpperCase()}`);
  });

  const shutdown = async () => {
    console.log('Shutting down gracefully...');
    httpServer.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap();
