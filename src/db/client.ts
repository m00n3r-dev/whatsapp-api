/**
 * better-sqlite3 client singleton, migrations, seed, and query helpers.
 *
 * Opens the database at DB_PATH (default ./data/whatsapp.db), runs the
 * schema migrations, seeds the initial API key, and exports typed
 * helper functions for the rest of the app.
 */

import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { migrate, type ApiKeyRow, type MessageRow, type MessageStatus, type NewMessageInput } from './schema';
export type { ApiKeyRow, MessageRow, MessageStatus, NewMessageInput };
import dotenv from 'dotenv';

dotenv.config(); // load .env before reading DB_PATH / API_KEY

// ── Helpers ────────────────────────────────────────────────────────────────────────

function nowISO(): string {
  return new Date().toISOString();
}

function resolveDbPath(): string {
  return path.resolve(process.cwd(), process.env.DB_PATH ?? 'data/whatsapp.db');
}

// ── Singleton setup ────────────────────────────────────────────────────────────────

const dbPath = resolveDbPath();
fs.mkdirSync(path.dirname(dbPath), { recursive: true });
const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

migrate(db);

// ── Seed: create the default API key on first run ───────────────────────────────────

const rawApiKey = process.env.API_KEY;
if (rawApiKey) {
  const count = db.prepare('SELECT COUNT(*) AS count FROM api_keys').get() as { count: number };
  if (count.count === 0) {
    const keyHash = createHash('sha256').update(rawApiKey).digest('hex');
    db.prepare('INSERT INTO api_keys (id, key_hash, label, created_at) VALUES (?, ?, ?, ?)').run(
      randomUUID(), keyHash, 'primary', nowISO(),
    );
  }
} else {
  console.warn('[db] API_KEY not set — skipping api_keys seed. The /api/* routes will have no valid key.');
}

export { db };

// ── Public helpers ─────────────────────────────────────────────────────────────────

const MESSAGE_COLUMNS =
  'id, api_key_id AS apiKeyId, to_number AS toNumber, body, status, error, batch_id AS batchId, created_at AS createdAt, sent_at AS sentAt';

/**
 * Hash an API key with SHA-256 for storage and lookup.
 */
export function hashApiKey(apiKey: string): string {
  return createHash('sha256').update(apiKey).digest('hex');
}

/**
 * Insert a new message with status 'queued' and return the full row.
 */
export function insertMessage(input: NewMessageInput): MessageRow {
  const id = randomUUID();
  const now = nowISO();
  db.prepare(
    'INSERT INTO messages (id, api_key_id, to_number, body, status, batch_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(id, input.apiKeyId, input.toNumber, input.body, 'queued', input.batchId ?? null, now);
  return getMessageById(id)!;
}

/**
 * Update a message's status (and optionally error / sentAt).
 * When status is 'sent' or 'delivered', sentAt auto-defaults to now unless explicitly provided.
 */
export function updateMessageStatus(
  id: string,
  status: MessageStatus,
  opts: { error?: string | null; sentAt?: string | null } = {},
): MessageRow | undefined {
  const sentAt =
    opts.sentAt !== undefined
      ? opts.sentAt
      : status === 'sent' || status === 'delivered'
        ? nowISO()
        : null;
  const error = opts.error !== undefined ? opts.error : null;
  db.prepare('UPDATE messages SET status = ?, error = ?, sent_at = ? WHERE id = ?').run(status, error, sentAt, id);
  return getMessageById(id);
}

/**
 * Retrieve a single message by its id.
 */
export function getMessageById(id: string): MessageRow | undefined {
  return db.prepare(`SELECT ${MESSAGE_COLUMNS} FROM messages WHERE id = ?`).get(id) as MessageRow | undefined;
}

/**
 * Retrieve all messages belonging to a batch, ordered by creation time.
 */
export function getMessagesByBatch(batchId: string): MessageRow[] {
  return db.prepare(`SELECT ${MESSAGE_COLUMNS} FROM messages WHERE batch_id = ? ORDER BY created_at ASC`).all(batchId) as MessageRow[];
}

/**
 * Look up an API key row by its SHA-256 hash.
 */
/**
 * Retrieve up to `limit` messages still in 'queued' status, oldest first.
 * Used by the message queue worker to pick up work.
 */
export function getQueuedMessages(limit: number): MessageRow[] {
  return db
    .prepare(`SELECT ${MESSAGE_COLUMNS} FROM messages WHERE status = 'queued' ORDER BY created_at ASC LIMIT ?`)
    .all(limit) as MessageRow[];
}

/**
 * Look up an API key row by its SHA-256 hash.
 */
export function getApiKeyByHash(keyHash: string): ApiKeyRow | undefined {
  const row = db.prepare(
    'SELECT id, key_hash AS keyHash, label, created_at AS createdAt, revoked FROM api_keys WHERE key_hash = ?'
  ).get(keyHash) as (Omit<ApiKeyRow, 'revoked'> & { revoked: number }) | undefined;
  if (!row) return undefined;
  return { ...row, revoked: !!row.revoked };
}
