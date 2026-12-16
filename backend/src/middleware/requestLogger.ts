import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';

/**
 * Lightweight request logger for local development diagnostics.
 */
export function requestLogger(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (env.nodeEnv === 'test') {
    next();
    return;
  }

  const startedAt = performance.now();

  res.on('finish', () => {
    const elapsedMs = (performance.now() - startedAt).toFixed(1);
    console.log(
      `[MANN API] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${elapsedMs}ms)`,
    );
  });

  next();
}
