/**
 * GET /api/health — public liveness + WhatsApp connection status.
 * No API key required.
 */

import { Router } from 'express';
import { getConnectionStatus } from '../../whatsapp/connection';

const router = Router();

router.get('/', (_req, res) => {
  res.json({ status: 'ok', whatsapp: getConnectionStatus() });
});

export default router;
