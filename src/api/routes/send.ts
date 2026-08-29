/**
 * POST /api/send — enqueue a single WhatsApp message.
 *
 * Body: { "to": "94771234567", "body": "hello" }
 * Returns 202 Accepted with the queued message row (status 'queued').
 * The actual WhatsApp send is picked up later by the message queue.
 */

import { Router } from 'express';
import { insertMessage } from '../../db/client';

const router = Router();

router.post('/', (req, res) => {
  const { to, body } = req.body ?? {};

  if (typeof to !== 'string' || to.trim() === '') {
    res.status(400).json({ error: '"to" is required and must be a non-empty string' });
    return;
  }
  if (typeof body !== 'string' || body.trim() === '') {
    res.status(400).json({ error: '"body" is required and must be a non-empty string' });
    return;
  }

  const message = insertMessage({
    apiKeyId: req.apiKey!.id,
    toNumber: to.trim(),
    body,
  });

  res.status(202).json({ message });
});

export default router;
