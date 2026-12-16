import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { env } from '../config/env.js';

/**
 * Operational application error used to produce consistent REST error responses.
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;
  public readonly isOperational: boolean;

  constructor(
    statusCode: number,
    code: string,
    message: string,
    details?: unknown,
    isOperational = true,
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = isOperational;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

interface ErrorResponseBody {
  error: {
    code: string;
    message: string;
    statusCode: number;
    details?: unknown;
  };
  path: string;
  timestamp: string;
}

function isMalformedJsonError(err: unknown): err is SyntaxError & { status: number } {
  return (
    err instanceof SyntaxError &&
    'status' in err &&
    (err as { status?: unknown }).status === 400
  );
}

/**
 * Centralised Express 5 error-handling middleware.
 * Express 5 automatically forwards rejected promises from async handlers here.
 */
export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  let statusCode = 500;
  let code = 'INTERNAL_SERVER_ERROR';
  let message = 'An unexpected server error occurred.';
  let details: unknown;

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    code = err.code;
    message = err.message;
    details = err.details;
  } else if (err instanceof multer.MulterError) {
    statusCode = 400;
    code = `UPLOAD_${err.code}`;
    if (err.code === 'LIMIT_FILE_SIZE') {
      message = 'Uploaded file exceeds the maximum allowed size limit.';
    } else if (err.code === 'LIMIT_FILE_COUNT') {
      message = 'Too many files selected in a single upload batch.';
    } else {
      message = err.message;
    }
  } else if (isMalformedJsonError(err)) {
    statusCode = 400;
    code = 'INVALID_JSON';
    message = 'Request body contains malformed JSON.';
  } else if (err instanceof Error && env.nodeEnv !== 'production') {
    message = err.message || message;
  }

  if (statusCode >= 500) {
    console.error('[MANN API Error]', {
      method: req.method,
      path: req.originalUrl,
      error: err instanceof Error ? err.stack ?? err.message : err,
    });
  }

  const payload: ErrorResponseBody = {
    error: {
      code,
      message,
      statusCode,
      ...(details !== undefined ? { details } : {}),
    },
    path: req.originalUrl,
    timestamp: new Date().toISOString(),
  };

  res.status(statusCode).json(payload);
}
