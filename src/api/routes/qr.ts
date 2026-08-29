/**
 * GET /qr — serve the current WhatsApp pairing QR as a PNG so it can be
 * scanned from a browser. Public (like /health): needed before the phone
 * is linked, when no API key exists yet. Returns 503 until a QR is ready.
 */

import { Router } from 'express';
import QRCode from 'qrcode';
import { getLatestQR } from '../../whatsapp/connection';

const router = Router();

router.get('/', async (_req, res) => {
  const qr = getLatestQR();
  if (!qr) {
    res.status(503).json({ status: 'error', error: 'No QR available yet — WhatsApp is still connecting.' });
    return;
  }
  try {
    const buf = await QRCode.toBuffer(qr, { width: 480, margin: 2 });
    res.type('image/png').send(buf);
  } catch (err) {
    res.status(500).json({ status: 'error', error: 'Failed to render QR' });
  }
});

export default router;
