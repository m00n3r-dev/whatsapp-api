/**
 * Message queue worker built on p-queue.
 *
 * Polls the messages table for rows in 'queued' status, sends each through
 * an injected sender function (the Baileys connection provides this later),
 * retries on failure, and updates the row to 'sent' / 'failed' (with error).
 * Sending is serialized and rate-limited via p-queue.
 */

import PQueue from 'p-queue';
import { getQueuedMessages, updateMessageStatus, type MessageRow } from '../db/client';

export type SendMessageFn = (message: MessageRow) => Promise<void>;

export interface MessageQueueOptions {
  /** Max concurrent send jobs (default 1 — WhatsApp should be serialized). */
  concurrency?: number;
  /** Max sends per second (default 3). */
  ratePerSecond?: number;
  /** Total attempts per message before it is marked failed (default 3). */
  retries?: number;
  /** Base delay between retries in ms, multiplied by the attempt (default 1000). */
  backoffMs?: number;
  /** How often to scan the DB for queued messages (default 1000). */
  pollIntervalMs?: number;
  /** Max rows fetched per poll (default 50). */
  batchSize?: number;
}

export interface MessageQueue {
  start(): void;
  stop(): Promise<void>;
  /** Number of jobs currently waiting or in flight. */
  readonly pending: number;
  readonly isRunning: boolean;
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function createMessageQueue(
  sendMessage: SendMessageFn,
  options: MessageQueueOptions = {},
): MessageQueue {
  const {
    concurrency = 1,
    ratePerSecond = 3,
    retries = 3,
    backoffMs = 1000,
    pollIntervalMs = 1000,
    batchSize = 50,
  } = options;

  const queue = new PQueue({
    concurrency,
    intervalCap: Math.max(1, Math.round(ratePerSecond)),
    interval: 1000, // intervalCap per 1s window
  });

  // Message ids that have a job queued or in flight — prevents the same row
  // being enqueued twice by overlapping polls.
  const inFlight = new Set<string>();
  let timer: NodeJS.Timeout | null = null;
  let polling = false;

  async function processMessage(message: MessageRow): Promise<void> {
    let lastError: string | undefined;
    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        await sendMessage(message);
        updateMessageStatus(message.id, 'sent');
        return;
      } catch (err) {
        lastError = err instanceof Error ? err.message : String(err);
        if (attempt < retries) {
          await delay(backoffMs * attempt);
        }
      }
    }
    updateMessageStatus(message.id, 'failed', { error: lastError });
  }

  async function poll(): Promise<void> {
    if (polling) return; // never run overlapping polls
    polling = true;
    try {
      const rows = getQueuedMessages(batchSize);
      for (const row of rows) {
        if (inFlight.has(row.id)) continue;
        inFlight.add(row.id);
        void queue
          .add(() => processMessage(row))
          .finally(() => inFlight.delete(row.id));
      }
    } finally {
      polling = false;
    }
  }

  return {
    start(): void {
      if (timer) return;
      void poll();
      timer = setInterval(() => void poll(), pollIntervalMs);
      timer.unref?.(); // don't keep the process alive just for polling
    },
    async stop(): Promise<void> {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
      await queue.onIdle();
    },
    get pending(): number {
      return queue.size + queue.pending;
    },
    get isRunning(): boolean {
      return timer !== null;
    },
  };
}
