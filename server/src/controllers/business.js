import { updateBusinessProfile } from '../services/business.js';
import { sendSuccess } from '../utils/response.js';

export function createBusinessController() {
  return {
    async updateProfile(req, res, next) {
      try {
        const updated = await updateBusinessProfile(req.business.id, req.body);

        return sendSuccess(res, {
          statusCode: 200,
          message: 'Update business profile successful',
          data: updated,
        });
      } catch (err) {
        return next(err);
      }
    },
  };
}
