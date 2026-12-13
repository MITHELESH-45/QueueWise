import { z } from 'zod';
import { BUSINESS_CATEGORIES } from '../constants/domain.js';
import {
  normalizeDisplayName,
  normalizeEmail,
  normalizeIndianMobile,
} from '../utils/normalize.js';

function collapsedNameSchema(fieldLabel) {
  return z
    .string({ message: `${fieldLabel} is required` })
    .transform((val) => val.trim().replace(/\s+/g, ' '))
    .refine((val) => val.length >= 2 && val.length <= 100, {
      message: `${fieldLabel} must be between 2 and 100 characters`,
    });
}

function requiredTextSchema(fieldLabel, min = 2, max = 100) {
  return z
    .string({ message: `${fieldLabel} is required` })
    .transform((val) => val.trim().replace(/\s+/g, ' '))
    .refine((val) => val.length >= min && val.length <= max, {
      message: `${fieldLabel} must be between ${min} and ${max} characters`,
    });
}

function optionalHttpUrlSchema() {
  return z
    .string()
    .trim()
    .refine(
      (val) => {
        try {
          const parsed = new URL(val);
          return parsed.protocol === 'http:' || parsed.protocol === 'https:';
        } catch {
          return false;
        }
      },
      { message: 'logoUrl must be a valid HTTP(S) URL' }
    )
    .nullable()
    .optional();
}

function optionalPhoneSchema() {
  return z
    .string()
    .trim()
    .transform((val, ctx) => {
      try {
        return normalizeIndianMobile(val);
      } catch {
        const compact = val.replace(/[\s()-]+/g, '');
        if (/^\+?[1-9]\d{6,14}$/.test(compact)) {
          return compact;
        }
        ctx.addIssue({
          code: 'custom',
          message: 'contactNumber must be a valid phone number',
        });
        return z.NEVER;
      }
    })
    .nullable()
    .optional();
}

const indianMobileSchema = z
  .string({ message: 'mobile is required' })
  .transform((val, ctx) => {
    try {
      return normalizeIndianMobile(val);
    } catch {
      ctx.addIssue({
        code: 'custom',
        message: 'mobile must be a valid Indian mobile number',
      });
      return z.NEVER;
    }
  });

const emailSchema = z
  .string({ message: 'email is required' })
  .trim()
  .email('email must be a valid email address')
  .transform((val) => normalizeEmail(val));

const passwordSchema = z
  .string({ message: 'password is required' })
  .refine((val) => val.length >= 8, 'password must be at least 8 characters')
  .refine(
    (val) => Buffer.byteLength(val, 'utf8') <= 72,
    'password must not exceed 72 UTF-8 bytes'
  );

export const registerSchema = z
  .object({
    ownerName: collapsedNameSchema('ownerName').transform(normalizeDisplayName),
    email: emailSchema,
    mobile: indianMobileSchema,
    password: passwordSchema,
    businessName: collapsedNameSchema('businessName').transform(normalizeDisplayName),
    category: z.enum(BUSINESS_CATEGORIES, {
      message: 'category must be a valid business category',
    }),
    city: requiredTextSchema('city', 2, 100),
    locality: requiredTextSchema('locality', 2, 100),
    address: requiredTextSchema('address', 2, 250),
    description: z
      .string()
      .trim()
      .max(500, 'description must not exceed 500 characters')
      .nullable()
      .optional(),
    contactNumber: optionalPhoneSchema(),
    logoUrl: optionalHttpUrlSchema(),
  })
  .strict();

export const loginSchema = z
  .object({
    email: emailSchema,
    password: z
      .string({ message: 'password is required' })
      .min(1, 'password is required'),
  })
  .strict();
