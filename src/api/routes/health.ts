/**
 * GET /health — public liveness endpoint for load balancers / uptime checks.
 *
 * Reports the server is up and the database is reachable (SELECT 1).
 */

import { Router } from 'express';
import { db } from '../../db/client';

const router = Router();

router.get('/', (_req, res) => {
  try {
    db.prepare('SELECT 1 AS ok').get();
    res.json({ status: 'ok', db: 'ok', uptime: process.uptime() });
  } catch {
    res.status(503).json({ status: 'error', db: 'unreachable' });
  }
});

export default router;
