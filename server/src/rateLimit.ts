import type { RequestHandler } from 'express';
import { HttpError } from './errors';

/** Fixed-window, in-memory, per-IP limit. Resets on restart; enough to stop a runaway client. */
export function rateLimit({ max, windowMs, message, now = Date.now }: {
  max: number;
  windowMs: number;
  message: string;
  now?: () => number;
}): RequestHandler {
  const windows = new Map<string, { count: number; resetAt: number }>();

  return (req, _res, next) => {
    const t = now();
    for (const [ip, w] of windows) if (w.resetAt <= t) windows.delete(ip);

    const key = req.ip ?? 'unknown';
    const w = windows.get(key) ?? { count: 0, resetAt: t + windowMs };
    w.count += 1;
    windows.set(key, w);
    next(w.count > max ? new HttpError(429, message) : undefined);
  };
}
