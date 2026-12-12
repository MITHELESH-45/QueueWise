import express from 'express';
import helmet from 'helmet';
import { createOriginMiddleware } from './middleware/origin.middleware.js';

export const API_BASE_PATH = '/api/v1';

/**
 * Creates and configures the Express application instance without starting a server.
 *
 * @param {{ ALLOWED_ORIGINS: string[] }} config
 * @returns {import('express').Express}
 */
export function createApp(config) {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());

  app.use(createOriginMiddleware(config.ALLOWED_ORIGINS));
  app.use(express.json({ limit: '32kb' }));

  app.use(API_BASE_PATH, (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  return app;
}
