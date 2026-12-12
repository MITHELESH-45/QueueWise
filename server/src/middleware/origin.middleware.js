const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Creates middleware that enforces exact Origin matching on unsafe HTTP methods.
 *
 * @param {string[]} allowedOrigins
 * @returns {import('express').RequestHandler}
 */
export function createOriginMiddleware(allowedOrigins = []) {
  const trustedOrigins = new Set(allowedOrigins);

  return function originMiddleware(req, res, next) {
    if (SAFE_METHODS.has(req.method.toUpperCase())) {
      return next();
    }

    const origin = req.get('origin');

    if (
      typeof origin !== 'string' ||
      origin.length === 0 ||
      origin === '*' ||
      origin.toLowerCase() === 'null' ||
      !trustedOrigins.has(origin)
    ) {
      return res.status(403).json({
        success: false,
        message: 'Request origin not allowed',
        code: 'INVALID_ORIGIN',
      });
    }

    return next();
  };
}
