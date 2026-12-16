import { Router } from 'express';
import { healthRouter } from './health.routes.js';
import { musicRouter } from '../modules/music/music.routes.js';

export const apiRouter = Router();

/**
 * Core system endpoints.
 */
apiRouter.use('/health', healthRouter);

/**
 * Feature modules.
 */
apiRouter.use('/music', musicRouter);

/**
 * Upcoming feature module routers:
 * - apiRouter.use('/pdf-studio', pdfStudioRouter);
 * - apiRouter.use('/image-studio', imageStudioRouter);
 * - apiRouter.use('/knowledge-vault', knowledgeVaultRouter);
 * - apiRouter.use('/write', mannWriteRouter);
 * - apiRouter.use('/utilities', utilitiesRouter);
 */
