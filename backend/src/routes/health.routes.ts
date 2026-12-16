import { Router, type Request, type Response } from 'express';
import { env } from '../config/env.js';
import { checkDatabaseHealth } from '../database/index.js';

export const healthRouter = Router();

/**
 * GET /api/health
 * Confirms backend reachability, active SQLite storage health, and version metadata.
 */
healthRouter.get('/', (_req: Request, res: Response) => {
  const database = checkDatabaseHealth();

  res.status(200).json({
    status: 'ok',
    service: 'mann-backend',
    version: env.appVersion,
    milestone: 'Phase 1 · MANN Music',
    environment: env.nodeEnv,
    database,
    uptimeSeconds: Number(process.uptime().toFixed(2)),
    timestamp: new Date().toISOString(),
  });
});
