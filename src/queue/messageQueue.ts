/**
 * Serial, rate-limited outbound message queue built on p-queue.
 *
 * Callers push jobs via enqueueMessage() and they are processed one at a
 * time (concurrency 1). Before every send the queue waits a randomized
 * 2-6s delay to stay safely under WhatsApp's throttling. Each job is sent
 * through sendWhatsAppMessage(); on success the row flips to 'sent' (with
 * sent_at), and on failure it is retried once then marked 'failed' with the
 * error saved. A single failing job never crashes the queue or blocks the
 * jobs that follow it.
 */

import PQueue from 'p-queue';
import { updateMessageStatus } from '../db/client';
import { sendWhatsAppMessage } from '../whatsapp/connection';

// Randomized delay applied before every send attempt (ms).
const MIN_DELAY_MS = 2000;
const MAX_DELAY_MS = 6000;

const queue = new PQueue({ concurrency: 1 });

const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function randomDelayMs(): number {
  return MIN_DELAY_MS + Math.floor(Math.random() * (MAX_DELAY_MS - MIN_DELAY_MS + 1));
}

/**
 * Process one job: randomized delay, send, retry once on failure, then mark
 * the message 'sent' or 'failed'. Never throws — all outcomes are recorded.
 */
async function processJob(messageId: string, to: string, body: string): Promise<void> {
  let lastError: string | undefined;

  for (let attempt = 1; attempt <= 2; attempt++) {
    await delay(randomDelayMs()); // randomized 2-6s before each send
    try {
      const result = await sendWhatsAppMessage(to, body);
      if (result.success) {
        updateMessageStatus(messageId, 'sent'); // sent_at set automatically
        return;
      }
      lastError = result.error;
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }

  updateMessageStatus(messageId, 'failed', { error: lastError ?? 'Unknown error' });
}

/**
 * Push a message onto the outbound queue. Returns immediately; the message
 * is sent asynchronously (serialized + rate-limited) and its DB status is
 * updated when the job settles.
 */
export function enqueueMessage(messageId: string, to: string, body: string): void {
  void queue.add(() => processJob(messageId, to, body)).catch((err) => {
    // Safety net: an unexpected rejection must not crash the queue.
    const msg = err instanceof Error ? err.message : String(err);
    try { updateMessageStatus(messageId, 'failed', { error: msg }); } catch { /* ignore */ }
  });
}

/** Number of jobs currently queued or in flight. */
export function getQueuePending(): number {
  return queue.size + queue.pending;
}
