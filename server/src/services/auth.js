import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Business } from '../models/business.js';
import { AppError } from '../utils/appError.js';

const BCRYPT_SALT_ROUNDS = 10;
const MAX_SLUG_RETRIES = 5;

function toBaseSlug(name) {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return slug.length > 0 ? slug : 'business';
}

function isDuplicateKeyFor(err, field) {
  if (err?.code !== 11000) return false;
  if (err.keyPattern && Object.prototype.hasOwnProperty.call(err.keyPattern, field)) {
    return true;
  }
  return typeof err.message === 'string' && err.message.includes(field);
}

export function signBusinessToken(businessId, jwtSecret) {
  return jwt.sign({ businessId: String(businessId) }, jwtSecret, {
    algorithm: 'HS256',
    expiresIn: '24h',
  });
}

/**
 * Registers a new business and embedded owner account.
 */
export async function registerBusiness(input, jwtSecret) {
  const passwordHash = await bcrypt.hash(input.password, BCRYPT_SALT_ROUNDS);
  const baseSlug = toBaseSlug(input.businessName);

  for (let attempt = 0; attempt < MAX_SLUG_RETRIES; attempt += 1) {
    const slug =
      attempt === 0
        ? baseSlug
        : `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`;

    try {
      const business = await Business.create({
        owner: {
          name: input.ownerName,
          email: input.email,
          mobile: input.mobile,
          passwordHash,
        },
        name: input.businessName,
        slug,
        category: input.category,
        city: input.city,
        locality: input.locality,
        address: input.address,
        description: input.description ?? null,
        contactNumber: input.contactNumber ?? null,
        logoUrl: input.logoUrl ?? null,
        isActive: true,
      });

      const token = signBusinessToken(business._id, jwtSecret);

      return {
        token,
        business: {
          id: String(business._id),
          name: business.name,
          slug: business.slug,
          ownerName: business.owner.name,
          email: business.owner.email,
        },
      };
    } catch (err) {
      if (isDuplicateKeyFor(err, 'owner.email')) {
        throw new AppError(
          409,
          'EMAIL_ALREADY_EXISTS',
          'An account with this email already exists'
        );
      }

      if (isDuplicateKeyFor(err, 'slug') && attempt < MAX_SLUG_RETRIES - 1) {
        continue;
      }

      throw err;
    }
  }

  throw new AppError(500, 'INTERNAL_SERVER_ERROR', 'Unable to allocate unique business slug');
}

/**
 * Authenticates an existing business owner by email and password.
 */
export async function loginBusiness({ email, password }, jwtSecret) {
  const business = await Business.findOne({ 'owner.email': email })
    .select('+owner.passwordHash')
    .lean();

  if (!business || !business.owner?.passwordHash) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const isPasswordValid = await bcrypt.compare(password, business.owner.passwordHash);
  if (!isPasswordValid) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  if (!business.isActive) {
    throw new AppError(403, 'ACCOUNT_INACTIVE', 'Business account is inactive');
  }

  const token = signBusinessToken(business._id, jwtSecret);

  return {
    token,
    business: {
      id: String(business._id),
      name: business.name,
      slug: business.slug,
      ownerName: business.owner.name,
    },
  };
}

/**
 * Retrieves the authenticated business and private owner profile without passwordHash.
 */
export async function getAuthenticatedProfile(businessId) {
  const business = await Business.findById(businessId).lean();

  if (!business) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Authentication required');
  }

  if (!business.isActive) {
    throw new AppError(403, 'ACCOUNT_INACTIVE', 'Business account is inactive');
  }

  return {
    id: String(business._id),
    name: business.name,
    slug: business.slug,
    owner: {
      name: business.owner.name,
      email: business.owner.email,
      mobile: business.owner.mobile,
    },
    category: business.category,
    city: business.city,
    locality: business.locality,
    address: business.address,
    description: business.description ?? null,
    contactNumber: business.contactNumber ?? null,
    logoUrl: business.logoUrl ?? null,
    isActive: business.isActive,
  };
}
