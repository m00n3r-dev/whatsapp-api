/**
 * Express middleware that guards the /api/* routes.
 *
 * Reads the X-API-Key header, hashes it with SHA-256, and looks it up in the
 * api_keys table. Rejects missing/invalid keys with 401 and revoked keys with
 * 403. On success attaches the ApiKeyRow to req.apiKey for handlers to use.
 */

import type { NextFunction, Request, Response } from 'express';
import { getApiKeyByHash, hashApiKey, type ApiKeyRow } from '../../db/client';

declare global {
  namespace Express {
    interface Request {
      apiKey?: ApiKeyRow;
    }
  }
}

export function requireApiKey(req: Request, res: Response, next: NextFunction): void {
  const header = req.header('X-API-Key');
  if (!header) {
    res.status(401).json({ error: 'Missing X-API-Key header' });
    return;
  }

  const apiKey = getApiKeyByHash(hashApiKey(header));
  if (!apiKey) {
    res.status(401).json({ error: 'Invalid API key' });
    return;
  }

  if (apiKey.revoked) {
    res.status(403).json({ error: 'API key revoked' });
    return;
  }

  req.apiKey = apiKey;
  next();
}
