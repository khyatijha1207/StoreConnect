import http from 'node:http';
import { createApp } from './app.js';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';
import { initSocket } from './sockets/socket.js';

async function startServer() {
  try {
    await connectDB(env.MONGO_URI);
    console.log(`[DB] Connected to MongoDB: ${env.MONGO_URI}`);

    const app = createApp();
    const httpServer = http.createServer(app);
    initSocket(httpServer);

    httpServer.listen(env.PORT, () => {
      console.log(`[StoreConnect] Backend listening on http://localhost:${env.PORT}`);
      console.log(`[StoreConnect] Socket.IO active | Allowed origins: ${env.CLIENT_ORIGIN}`);
      console.log(`[StoreConnect] Optional AI service URL: ${env.AI_SERVICE_URL}`);
    });
  } catch (err) {
    console.error('[StoreConnect] Fatal startup error:', err.message);
    process.exit(1);
  }
}

startServer();
