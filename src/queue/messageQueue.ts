/**
 * Outbound message queue built on p-queue.
 *
 * Will serialize message sends, apply per-recipient rate limits, and retry
 * failed sends with backoff.
 */
