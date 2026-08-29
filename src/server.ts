/**
 * Entry point for the whatsapp-api HTTP server.
 *
 * Boots the Express app, opens the database (migrations + seed), and wires
 * up the API routes. WhatsApp sending is not wired yet — the routes only
 * enqueue messages into the DB for now.
 */

import express from 'express';
import dotenv from 'dotenv';
import pino from 'pino';

import './db/client'; // open DB, run migrations, seed API key
import { requireApiKey } from './api/middleware/apiKey';
import healthRouter from './api/routes/health';
import qrRouter from './api/routes/qr';
import sendRouter from './api/routes/send';
import sendBulkRouter from './api/routes/sendBulk';
import statusRouter from './api/routes/status';
import { startWhatsApp } from './whatsapp/connection';

dotenv.config();

const app = express();
const logger = pino();
const port = Number(process.env.PORT ?? 3000);

app.use(express.json());

// Public routes (no API key needed).
app.use('/health', healthRouter);
app.use('/api/health', healthRouter);
app.use('/qr', qrRouter);

// Everything under /api requires a valid API key.
app.use('/api', requireApiKey);
app.use('/api/send', sendRouter);
app.use('/api/send-bulk', sendBulkRouter);
app.use('/api', statusRouter);

app.listen(port, () => {
  logger.info(`whatsapp-api listening on http://localhost:${port}`);
  // Boot the WhatsApp connection (prints a QR if no session exists yet).
  void startWhatsApp().catch((err) => logger.error({ err }, 'failed to start WhatsApp connection'));
});
