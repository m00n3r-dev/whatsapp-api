/**
 * Entry point for the whatsapp-api HTTP server.
 *
 * Will wire together the Express app, the Baileys connection, the message
 * queue, and the API routes. For now it only boots the server so that
 * `npm run dev` runs.
 */

import express from 'express';
import dotenv from 'dotenv';
import pino from 'pino';

dotenv.config();

const app = express();
const logger = pino();
const port = Number(process.env.PORT ?? 3000);

app.use(express.json());

app.listen(port, () => {
  logger.info(`whatsapp-api listening on http://localhost:${port}`);
});
