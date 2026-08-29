/**
 * POST /api/send-bulk — enqueue up to 100 messages under one batch id.
 *
 * Body: { "messages": [{ "to": "94771234567", "message": "hello" }, ...] }
 * Validates every entry, inserts all as 'queued' with a shared batch_id,
 * enqueues each via the message queue, and responds immediately with the
 * batch id and the ids of every queued message.
 */

import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { insertMessage } from '../../db/client';
import { enqueueMessage } from '../../queue/messageQueue';

const router = Router();

// Same basic phone regex as the single send route.
const PHONE_RE = /^\+?\d{8,15}$/;

router.post('/', (req, res) => {
  const { messages } = req.body ?? {};

  if (!Array.isArray(messages)) {
    res.status(400).json({ error: '"messages" must be an array' });
    return;
  }
  if (messages.length === 0) {
    res.status(400).json({ error: '"messages" must not be empty' });
    return;
  }
  if (messages.length > 100) {
    res.status(400).json({ error: '"messages" must not exceed 100 items' });
    return;
  }

  // Validate every entry before inserting anything (no partial writes).
  const items: { to: string; message: string }[] = [];
  for (const item of messages as unknown[]) {
    const msg = item as { to?: unknown; message?: unknown } | null;
    if (!msg ||
        typeof msg.to !== 'string' || !PHONE_RE.test(msg.to.trim()) ||
        typeof msg.message !== 'string' || msg.message.trim() === '') {
      res.status(400).json({
        error: 'Each message must have a valid "to" (phone with country code) and non-empty "message"',
      });
      return;
    }
    items.push({ to: msg.to.trim(), message: msg.message });
  }

  const batchId = randomUUID();
  const messageIds: string[] = [];

  for (const item of items) {
    const row = insertMessage({
      apiKeyId: req.apiKeyId!, // set by requireApiKey middleware
      toNumber: item.to,
      body: item.message, // column is `body`, request field is `message`
      batchId,
    });
    messageIds.push(row.id);
    enqueueMessage(row.id, row.toNumber, row.body);
  }

  res.status(202).json({ batchId, messageIds });
});

export default router;
