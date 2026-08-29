/**
 * SQLite schema definitions, migrations, and shared types.
 *
 * Exports the DDL statements, a migrate() function, and the TS types
 * used by client.ts and the rest of the app.
 */

import type Database from 'better-sqlite3';

// ── Types ──────────────────────────────────────────────────────────────────────────

export type MessageStatus = 'queued' | 'sent' | 'failed' | 'delivered';

export interface ApiKeyRow {
  id: string;
  keyHash: string;
  label: string;
  createdAt: string;
  revoked: boolean;
}

export interface MessageRow {
  id: string;
  apiKeyId: string;
  toNumber: string;
  body: string;
  status: MessageStatus;
  error: string | null;
  batchId: string | null;
  createdAt: string;
  sentAt: string | null;
}

export interface NewMessageInput {
  apiKeyId: string;
  toNumber: string;
  body: string;
  batchId?: string | null;
}

// ── DDL ────────────────────────────────────────────────────────────────────────────
// Timestamps use ISO 8601 (strftime → matches JS toISOString() format).

export const SCHEMA_SQL: string[] = [
  `CREATE TABLE IF NOT EXISTS api_keys (
    id         TEXT PRIMARY KEY,
    key_hash   TEXT NOT NULL UNIQUE,
    label      TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    revoked    INTEGER NOT NULL DEFAULT 0 CHECK (revoked IN (0, 1))
  )`,

  `CREATE TABLE IF NOT EXISTS messages (
    id         TEXT PRIMARY KEY,
    api_key_id TEXT NOT NULL REFERENCES api_keys(id),
    to_number  TEXT NOT NULL,
    body       TEXT NOT NULL,
    status     TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','sent','failed','delivered')),
    error      TEXT,
    batch_id   TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    sent_at    TEXT
  )`,

  `CREATE INDEX IF NOT EXISTS idx_messages_api_key_id ON messages(api_key_id)`,
  `CREATE INDEX IF NOT EXISTS idx_messages_batch_id ON messages(batch_id)`,
];

// ── Migrate ────────────────────────────────────────────────────────────────────────

/**
 * Apply all DDL statements in order. Safe to call on every startup —
 * every statement uses IF NOT EXISTS, so this is idempotent.
 */
export function migrate(db: Database.Database): void {
  for (const sql of SCHEMA_SQL) {
    db.exec(sql);
  }
}
