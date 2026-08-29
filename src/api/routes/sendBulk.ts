/**
 * POST /api/send-bulk — enqueue many WhatsApp messages under one batch id.
 *
 * Body: { "messages": [{ "to": "...", "body": "..." }, ...] }
 * Returns 202 with a batchId so callers can track the whole batch, plus the
 * id/status of each queued message.
 */

import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { insertMessage } from '../../db/client';

const router = Router();

router.post('/', (req, res) => {
  const { messages } = req.body ?? {};

  if (!Array.isArray(messages) || messages.length === 0) {
    res.status(400).json({ error: '"messages" must be a non-empty array of { to, body }' });
    return;
  }

  // Validate every entry before inserting anything (no partial writes).
  const items: { to: string; body: string }[] = [];
  for (const item of messages as unknown[]) {
    const msg = item as { to?: unknown; body?: unknown } | null;
    if (!msg || typeof msg.to !== 'string' || msg.to.trim() === '' || typeof msg.body !== 'string' || msg.body.trim() === '') {
      res.status(400).json({ error: 'Each message must have a non-empty "to" and "body"' });
      return;
    }
    items.push({ to: msg.to.trim(), body: msg.body });
  }

  const batchId = randomUUID();
  const inserted: { id: string; to: string; status: string }[] = [];
  for (const item of items) {
    const row = insertMessage({ apiKeyId: req.apiKey!.id, toNumber: item.to, body: item.body, batchId });
    inserted.push({ id: row.id, to: row.toNumber, status: row.status });
  }

  res.status(202).json({ batchId, queued: inserted.length, messages: inserted });
});

export default router;
