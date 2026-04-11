require('dotenv').config();
const cors = require('cors');
const express = require('express');
const { createServer } = require('node:http');
const mongoose = require('mongoose');
const { Server } = require('socket.io');
const { setupSocketHandlers } = require('./socket/handlers');
const { setupRESTRoutes } = require('./routes');
const logger = require('./utils/logger');
const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: { origin: '*' },
  maxHttpBufferSize: 1e7,
  pingTimeout: 60000,
  pingInterval: 25000,
});
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.get('/healthz', (_, res) => res.json({ status: 'ok' }));
setupRESTRoutes(app);
setupSocketHandlers(io);
async function bootstrap() {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error('MONGODB_URI is required');
  }
  await mongoose.connect(mongoUri);
  logger.info('[DB] MongoDB connected');
  const port = Number(process.env.PORT) || 3001;
  httpServer.listen(port, () => {
    logger.info(`[Server] Running on port ${port}`);
    logger.info(`[Ollama] ${process.env.OLLAMA_BASE_URL || 'http://localhost:11434'}`);
    logger.info(`[Whisper] ${process.env.WHISPER_SERVER_URL || 'http://localhost:8080'}`);
  });
}
bootstrap().catch((error) => {
  logger.error(`[Boot] Failed to start: ${error.message}`);
  process.exit(1);
});
