import { Router } from 'express';
import { createAuthController } from '../controllers/auth.js';
import { createAuthMiddleware } from '../middleware/auth.js';
import { authRateLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { loginSchema, registerSchema } from '../validators/auth.js';

export function createAuthRouter(config) {
  const router = Router();
  const isProduction = config.NODE_ENV === 'production';
  const authMiddleware = createAuthMiddleware(config.JWT_SECRET);
  const controller = createAuthController({
    jwtSecret: config.JWT_SECRET,
    isProduction,
  });

  router.post(
    '/register',
    authRateLimiter,
    validate(registerSchema),
    controller.register
  );
  router.post('/login', authRateLimiter, validate(loginSchema), controller.login);
  router.get('/profile', authMiddleware, controller.getProfile);
  router.post('/logout', controller.logout);

  return router;
}
