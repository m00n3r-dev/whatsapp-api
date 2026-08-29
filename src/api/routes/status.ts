/**
 * GET /api/status            — WhatsApp connection state + queue depth.
 * GET /api/messages/:id      — single message row (404 if not found).
 * GET /api/messages?batchId= — all messages in a batch.
 */

import { Router } from 'express';
import { db, getMessageById, getMessagesByBatch } from '../../db/client';
import { getConnectionStatus } from '../../whatsapp/connection';

const router = Router();

router.get('/status', (_req, res) => {
  const { c } = db.prepare("SELECT COUNT(*) AS c FROM messages WHERE status = 'queued'").get() as { c: number };
  const connection = getConnectionStatus();
  res.json({
    status: 'ok',
    whatsapp: { connected: connection === 'connected', connection },
    queueDepth: c,
    uptime: process.uptime(),
  });
});

router.get('/messages', (req, res) => {
  const batchId = req.query.batchId;
  if (typeof batchId !== 'string' || batchId.trim() === '') {
    res.status(400).json({ error: '"batchId" query parameter is required' });
    return;
  }
  const rows = getMessagesByBatch(batchId);
  res.json({ batchId, count: rows.length, messages: rows });
});

router.get('/messages/:id', (req, res) => {
  const row = getMessageById(req.params.id);
  if (!row) {
    res.status(404).json({ error: 'Message not found' });
    return;
  }
  res.json({ message: row });
});

export default router;
