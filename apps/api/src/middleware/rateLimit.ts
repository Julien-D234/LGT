import type { Request, Response, NextFunction } from 'express';
import { config } from '../config';

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const store = new Map<string, RateLimitEntry>();

export function rateLimit(req: Request, res: Response, next: NextFunction): void {
  const key = req.ip ?? 'unknown';
  const now = Date.now();
  const entry = store.get(key);

  if (!entry || now > entry.resetAt) {
    store.set(key, { count: 1, resetAt: now + config.rateLimit.windowMs });
    next();
    return;
  }

  entry.count += 1;

  if (entry.count > config.rateLimit.max) {
    res.status(429).json({
      error: { code: 'RATE_LIMITED', message: 'Trop de requêtes, réessayez plus tard' },
    });
    return;
  }

  next();
}
