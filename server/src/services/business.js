import { Business } from '../models/business.js';
import { AppError } from '../utils/appError.js';

const UPDATABLE_PROFILE_FIELDS = [
  'name',
  'description',
  'contactNumber',
  'logoUrl',
  'category',
  'city',
  'locality',
  'address',
];

/**
 * Updates allowed public profile fields for the authenticated business.
 * Preserves slug, owner credentials, and account status.
 */
export async function updateBusinessProfile(businessId, updates) {
  const safeUpdates = {};
  for (const field of UPDATABLE_PROFILE_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(updates, field)) {
      safeUpdates[field] = updates[field];
    }
  }

  const updated = await Business.findByIdAndUpdate(
    businessId,
    { $set: safeUpdates },
    { new: true, runValidators: true }
  ).lean();

  if (!updated) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Authentication required');
  }

  return {
    id: String(updated._id),
    name: updated.name,
    slug: updated.slug,
    category: updated.category,
    city: updated.city,
    locality: updated.locality,
    address: updated.address,
    description: updated.description ?? null,
    contactNumber: updated.contactNumber ?? null,
    logoUrl: updated.logoUrl ?? null,
  };
}
