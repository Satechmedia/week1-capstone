import { Request, Response, NextFunction } from 'express';
import { ApiError } from '../utils/ApiError';
import { env } from '../config/env';

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof ApiError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(err.details ? { errors: err.details } : {}),
    });
    return;
  }

  // Mongoose duplicate key
  const anyErr = err as { code?: number; keyValue?: Record<string, unknown>; message?: string };
  if (anyErr && anyErr.code === 11000) {
    const field = anyErr.keyValue ? Object.keys(anyErr.keyValue)[0] : 'field';
    res.status(409).json({
      success: false,
      message: `A record with that ${field} already exists`,
    });
    return;
  }

  // Fallback
  if (!env.isTest) {
    // eslint-disable-next-line no-console
    console.error('Unhandled error:', err);
  }
  res.status(500).json({
    success: false,
    message: 'Internal server error',
    ...(env.nodeEnv === 'development' && anyErr?.message
      ? { detail: anyErr.message }
      : {}),
  });
}
