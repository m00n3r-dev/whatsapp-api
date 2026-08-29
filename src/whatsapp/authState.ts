/**
 * Baileys authentication-state persistence.
 *
 * Wraps useMultiFileAuthState to save/load session credentials (creds + keys)
 * to/from a folder on disk (SESSION_PATH), so a WhatsApp session survives
 * server restarts. The folder is created automatically by Baileys.
 */

import path from 'node:path';
import { useMultiFileAuthState, type AuthenticationState } from '@whiskeysockets/baileys';

export interface AuthState {
  state: AuthenticationState;
  saveCreds: () => Promise<void>;
}

/**
 * Resolve the session storage folder (default ./data/session).
 */
export function resolveSessionPath(): string {
  return path.resolve(process.cwd(), process.env.SESSION_PATH ?? 'data/session');
}

/**
 * Load (or lazily initialize) the persisted auth state.
 */
export async function loadAuthState(): Promise<AuthState> {
  return useMultiFileAuthState(resolveSessionPath());
}
