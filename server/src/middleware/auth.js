import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { Business } from '../models/business.js';
import { AppError } from '../utils/appError.js';

export const AUTH_COOKIE_NAME = 'queuewise_token';

function parseCookieValue(cookieHeader, name) {
  if (typeof cookieHeader !== 'string' || cookieHeader.length === 0) {
    return null;
  }

  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eqIndex = part.indexOf('=');
    if (eqIndex === -1) continue;

    const key = part.slice(0, eqIndex).trim();
    if (key === name) {
      const rawValue = part.slice(eqIndex + 1).trim();
      try {
        return decodeURIComponent(rawValue);
      } catch {
        return rawValue;
      }
    }
  }

  return null;
}

/**
 * Creates middleware that authenticates the business owner via the queuewise_token HttpOnly cookie.
 *
 * @param {string} jwtSecret
 * @returns {import('express').RequestHandler}
 */
export function createAuthMiddleware(jwtSecret) {
  return async function authMiddleware(req, _res, next) {
    try {
      const token = parseCookieValue(req.headers.cookie, AUTH_COOKIE_NAME);
      if (!token) {
        return next(new AppError(401, 'UNAUTHENTICATED', 'Authentication required'));
      }

      let payload;
      try {
        payload = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] });
      } catch (err) {
        if (err?.name === 'TokenExpiredError') {
          return next(new AppError(401, 'TOKEN_EXPIRED', 'Authentication token expired'));
        }
        return next(new AppError(401, 'UNAUTHENTICATED', 'Invalid authentication token'));
      }

      const businessId = payload?.businessId;
      if (typeof businessId !== 'string' || !mongoose.isValidObjectId(businessId)) {
        return next(new AppError(401, 'UNAUTHENTICATED', 'Invalid authentication token'));
      }

      const business = await Business.findById(businessId).lean();
      if (!business) {
        return next(new AppError(401, 'UNAUTHENTICATED', 'Invalid authentication token'));
      }

      if (!business.isActive) {
        return next(new AppError(403, 'ACCOUNT_INACTIVE', 'Business account is inactive'));
      }

      req.business = {
        id: String(business._id),
        slug: business.slug,
        name: business.name,
        isActive: business.isActive,
      };

      return next();
    } catch (err) {
      return next(err);
    }
  };
}
