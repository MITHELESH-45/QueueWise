import { AppError } from '../utils/appError.js';

/**
 * Fallback middleware for unknown routes.
 */
export function notFoundMiddleware(_req, _res, next) {
  next(new AppError(404, 'NOT_FOUND', 'Route not found'));
}

/**
 * Centralized Express error-handling middleware.
 * Formats all errors into the finalized QueueWise error envelope without leaking internals.
 */
export function errorMiddleware(err, _req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      code: err.code,
    });
  }

  if (
    err?.type === 'entity.parse.failed' ||
    (err instanceof SyntaxError && err.status === 400 && 'body' in err)
  ) {
    return res.status(400).json({
      success: false,
      message: 'Malformed JSON request body',
      code: 'VALIDATION_ERROR',
    });
  }

  if (err?.type === 'entity.too.large' || err?.status === 413) {
    return res.status(400).json({
      success: false,
      message: 'Request body exceeds the 32 KB size limit',
      code: 'VALIDATION_ERROR',
    });
  }

  return res.status(500).json({
    success: false,
    message: 'Internal server error',
    code: 'INTERNAL_SERVER_ERROR',
  });
}
