import type { NextFunction, Request, Response } from 'express';
import { AppError } from './errorHandler.js';

/**
 * Forwards unmatched routes into the centralised error handler.
 */
export function notFoundHandler(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  next(
    new AppError(
      404,
      'ROUTE_NOT_FOUND',
      `Endpoint not found: ${req.method} ${req.originalUrl}`,
    ),
  );
}
