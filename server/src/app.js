import express from 'express';
import helmet from 'helmet';
import { checkDatabaseHealth } from './config/db.js';
import { createOriginMiddleware } from './middleware/origin.js';
import { notFoundMiddleware, errorMiddleware } from './middleware/error.js';
import { createAuthRouter } from './routes/auth.js';
import { createBusinessRouter } from './routes/business.js';
import { AppError } from './utils/appError.js';
import { sendSuccess } from './utils/response.js';

export const API_BASE_PATH = '/api/v1';

/**
 * Creates and configures the Express application instance without starting a server.
 *
 * @param {{ NODE_ENV?: string, JWT_SECRET: string, ALLOWED_ORIGINS: string[] }} config
 * @param {{
 *   checkDbHealth?: () => Promise<boolean>,
 *   registerTestRoutes?: (app: import('express').Express) => void
 * }} [options]
 * @returns {import('express').Express}
 */
export function createApp(config, options = {}) {
  const { checkDbHealth = checkDatabaseHealth, registerTestRoutes } = options;
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());

  app.use(createOriginMiddleware(config.ALLOWED_ORIGINS));
  app.use(express.json({ limit: '32kb' }));

  app.use(API_BASE_PATH, (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.get(`${API_BASE_PATH}/health`, async (_req, res, next) => {
    try {
      const isHealthy = await checkDbHealth();
      if (!isHealthy) {
        return next(
          new AppError(503, 'SERVICE_UNAVAILABLE', 'Database service unavailable')
        );
      }

      return sendSuccess(res, {
        statusCode: 200,
        message: 'Application health check successful',
        data: {
          status: 'UP',
          database: 'CONNECTED',
        },
      });
    } catch {
      return next(
        new AppError(503, 'SERVICE_UNAVAILABLE', 'Database service unavailable')
      );
    }
  });

  app.use(`${API_BASE_PATH}/auth`, createAuthRouter(config));
  app.use(`${API_BASE_PATH}/businesses`, createBusinessRouter(config));

  if (typeof registerTestRoutes === 'function') {
    registerTestRoutes(app);
  }

  app.use(notFoundMiddleware);
  app.use(errorMiddleware);

  return app;
}
