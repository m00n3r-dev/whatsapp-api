/**
 * Express middleware that guards the /api/* routes.
 *
 * Reads the X-API-Key header, hashes it with SHA-256, and looks it up in the
 * api_keys table via getApiKeyByHash(). Missing, unknown, or revoked keys are
 * rejected with 401 and a clear JSON error. On success attaches the ApiKeyRow
 * (req.apiKey) plus the key id (req.apiKeyId) for downstream handlers.
 */

import type { NextFunction, Request, Response } from 'express';
import { getApiKeyByHash, hashApiKey, type ApiKeyRow } from '../../db/client';

declare global {
  namespace Express {
    interface Request {
      apiKey?: ApiKeyRow;
      apiKeyId?: string;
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
    res.status(401).json({ error: 'API key revoked' });
    return;
  }

  req.apiKey = apiKey;
  req.apiKeyId = apiKey.id;
  next();
}
