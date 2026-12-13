import {
  getAuthenticatedProfile,
  loginBusiness,
  registerBusiness,
} from '../services/auth.js';
import { AUTH_COOKIE_NAME } from '../middleware/auth.js';
import { sendSuccess } from '../utils/response.js';

const ONE_DAY_MS = 86400 * 1000;

function getCookieOptions(isProduction, maxAge = ONE_DAY_MS) {
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/',
    maxAge,
  };
}

export function createAuthController({ jwtSecret, isProduction }) {
  return {
    async register(req, res, next) {
      try {
        const { token, business } = await registerBusiness(req.body, jwtSecret);
        res.cookie(AUTH_COOKIE_NAME, token, getCookieOptions(isProduction));

        return sendSuccess(res, {
          statusCode: 201,
          message: 'Register business successful',
          data: business,
        });
      } catch (err) {
        return next(err);
      }
    },

    async login(req, res, next) {
      try {
        const { token, business } = await loginBusiness(req.body, jwtSecret);
        res.cookie(AUTH_COOKIE_NAME, token, getCookieOptions(isProduction));

        return sendSuccess(res, {
          statusCode: 200,
          message: 'Login successful',
          data: business,
        });
      } catch (err) {
        return next(err);
      }
    },

    async getProfile(req, res, next) {
      try {
        const profile = await getAuthenticatedProfile(req.business.id);

        return sendSuccess(res, {
          statusCode: 200,
          message: 'Get authenticated profile successful',
          data: profile,
        });
      } catch (err) {
        return next(err);
      }
    },

    async logout(_req, res, next) {
      try {
        res.cookie(AUTH_COOKIE_NAME, '', getCookieOptions(isProduction, 0));

        return sendSuccess(res, {
          statusCode: 200,
          message: 'Logout successful',
          data: null,
        });
      } catch (err) {
        return next(err);
      }
    },
  };
}
