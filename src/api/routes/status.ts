/**
 * GET /api/status — report WhatsApp connection state and queue depth.
 *
 * The WhatsApp connection module isn't wired up yet, so connected is always
 * false for now. queueDepth reflects queued messages still in the DB.
 */

import { Router } from 'express';
import { db } from '../../db/client';

const router = Router();

router.get('/', (_req, res) => {
  const { c } = db.prepare("SELECT COUNT(*) AS c FROM messages WHERE status = 'queued'").get() as { c: number };
  res.json({
    status: 'ok',
    whatsapp: { connected: false },
    queueDepth: c,
    uptime: process.uptime(),
  });
});

export default router;
