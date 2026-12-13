import { Router } from 'express';
import { createBusinessController } from '../controllers/business.js';
import { createAuthMiddleware } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { updateBusinessProfileSchema } from '../validators/business.js';

export function createBusinessRouter(config) {
  const router = Router();
  const authMiddleware = createAuthMiddleware(config.JWT_SECRET);
  const controller = createBusinessController();

  router.patch(
    '/profile',
    authMiddleware,
    validate(updateBusinessProfileSchema),
    controller.updateProfile
  );

  return router;
}
