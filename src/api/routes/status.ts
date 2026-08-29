/**
 * GET /api/status — report WhatsApp connection state and queue depth.
 */

import { Router } from 'express';
import { db } from '../../db/client';
import { getConnectionStatus } from '../../whatsapp/connection';

const router = Router();

router.get('/', (_req, res) => {
  const { c } = db.prepare("SELECT COUNT(*) AS c FROM messages WHERE status = 'queued'").get() as { c: number };
  const connection = getConnectionStatus();
  res.json({
    status: 'ok',
    whatsapp: { connected: connection === 'connected', connection },
    queueDepth: c,
    uptime: process.uptime(),
  });
});

export default router;
