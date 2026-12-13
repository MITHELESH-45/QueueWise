import { rateLimit } from 'express-rate-limit';

/**
 * Rate limiter for authentication endpoints (register/login).
 *
 * @param {{ windowMs?: number, limit?: number }} [options]
 */
export function createAuthRateLimiter(options = {}) {
  return rateLimit({
    windowMs: options.windowMs ?? 15 * 60 * 1000,
    limit: options.limit ?? 20,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        message: 'Too many authentication attempts; please try again later',
        code: 'RATE_LIMIT_EXCEEDED',
      });
    },
  });
}

export const authRateLimiter = createAuthRateLimiter();
