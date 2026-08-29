/**
 * WhatsApp connection lifecycle built on @whiskeysockets/baileys.
 *
 * Creates the Baileys socket, prints a QR code when a fresh pairing is
 * needed, auto-reconnects on non-logout disconnects, and exposes the
 * connection status + a sendMessage helper to the rest of the app.
 */

import { Browsers, DisconnectReason, makeWASocket, type WASocket } from '@whiskeysockets/baileys';
import qrcode from 'qrcode-terminal';
import { loadAuthState } from './authState';

export type ConnectionStatus = 'connected' | 'connecting' | 'disconnected';

let sock: WASocket | null = null;
let latestQR: string | null = null;
let status: ConnectionStatus = 'disconnected';
let reconnectAttempt = 0;
let reconnectTimer: NodeJS.Timeout | null = null;
let started = false;

export function getConnectionStatus(): ConnectionStatus {
  return status;
}

/**
 * The most recent pairing QR string (null until one is generated).
 * Used by the /qr endpoint to serve a fresh, scannable image.
 */
export function getLatestQR(): string | null {
  return latestQR;
}

async function connect(): Promise<void> {
  const { state, saveCreds } = await loadAuthState();
  sock = makeWASocket({
    auth: state,
    browser: Browsers.ubuntu('WhatsApp API'),
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      latestQR = qr;
      console.log('\n[whatsapp] Scan this QR code with WhatsApp > Linked Devices to link this server:');
      console.log('[whatsapp] RAW_QR=' + qr); // raw code for external QR rendering
      qrcode.generate(qr, { small: true });
    }

    if (connection === 'open') {
      status = 'connected';
      reconnectAttempt = 0;
      console.log('[whatsapp] Connected to WhatsApp');
    } else if (connection === 'connecting') {
      status = 'connecting';
      console.log('[whatsapp] Connecting...');
    } else if (connection === 'close') {
      status = 'disconnected';
      const statusCode = (lastDisconnect?.error as { output?: { statusCode?: number } } | undefined)?.output?.statusCode;

      if (statusCode === DisconnectReason.loggedOut) {
        console.log('[whatsapp] Logged out — re-link required. Restart the server and scan a new QR code. Not reconnecting.');
        return; // never loop on logout
      }

      reconnectAttempt += 1;
      const delayMs = Math.min(3000 * reconnectAttempt, 60000); // backoff: 3s, 6s, ... max 60s
      console.log(`[whatsapp] Connection closed (status=${statusCode ?? 'unknown'}) — reconnecting in ${delayMs}ms`);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      reconnectTimer = setTimeout(() => { void connect(); }, delayMs);
    }
  });
}

/**
 * Initialise the WhatsApp connection. Idempotent — safe to call on every boot.
 */
export async function startWhatsApp(): Promise<void> {
  if (started) return;
  started = true;
  await connect();
}

/**
 * Send a text message. `to` is a phone number (digits, with country code) or
 * an already-formatted JID. Returns success/failure instead of throwing.
 */
export async function sendWhatsAppMessage(
  to: string,
  body: string,
): Promise<{ success: boolean; error?: string }> {
  if (!sock || status !== 'connected') {
    return { success: false, error: 'WhatsApp is not connected' };
  }

  const jid = to.includes('@') ? to : `${to.replace(/\D/g, '')}@s.whatsapp.net`;
  if (jid === '@s.whatsapp.net') {
    return { success: false, error: 'Invalid phone number' };
  }

  try {
    await sock.sendMessage(jid, { text: body });
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}