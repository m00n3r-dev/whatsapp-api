/**
 * POST /api/send — enqueue a single WhatsApp message.
 *
 * Body: { "to": "94771234567", "message": "hello" }
 * Validates the recipient number with a basic country-code regex, inserts a
 * 'queued' row linked to the calling API key, pushes the job onto the
 * outbound queue, and responds immediately with { id, status: "queued" }.
 * The actual WhatsApp send happens asynchronously via the queue.
 */

import { Router } from 'express';
import { insertMessage } from '../../db/client';
import { enqueueMessage } from '../../queue/messageQueue';

const router = Router();

// Basic sanity check: optional leading '+', then 8-15 digits total
// (country code + subscriber number). WhatsApp does the real lookup.
const PHONE_RE = /^\+?\d{8,15}$/;

router.post('/', (req, res) => {
  const { to, message } = req.body ?? {};

  if (typeof to !== 'string' || !PHONE_RE.test(to.trim())) {
    res.status(400).json({
      error: '"to" must be a phone number with country code (e.g. 94771234567 or +94771234567)',
    });
    return;
  }
  if (typeof message !== 'string' || message.trim() === '') {
    res.status(400).json({ error: '"message" is required and must be a non-empty string' });
    return;
  }

  const row = insertMessage({
    apiKeyId: req.apiKeyId!, // set by requireApiKey middleware
    toNumber: to.trim(),
    body: message, // column is `body`, request field is `message`
  });

  // Fire-and-forget: the queue sends asynchronously and updates the row.
  enqueueMessage(row.id, row.toNumber, row.body);

  res.status(202).json({ id: row.id, status: row.status });
});

export default router;
