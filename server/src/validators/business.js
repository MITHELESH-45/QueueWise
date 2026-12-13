import { z } from 'zod';
import { BUSINESS_CATEGORIES } from '../constants/domain.js';
import { normalizeDisplayName, normalizeIndianMobile } from '../utils/normalize.js';

function optionalCollapsedText(fieldLabel, min = 2, max = 100) {
  return z
    .string()
    .transform((val) => val.trim().replace(/\s+/g, ' '))
    .refine((val) => val.length >= min && val.length <= max, {
      message: `${fieldLabel} must be between ${min} and ${max} characters`,
    })
    .optional();
}

export const updateBusinessProfileSchema = z
  .object({
    name: optionalCollapsedText('name', 2, 100).transform((val) =>
      val === undefined ? undefined : normalizeDisplayName(val)
    ),
    description: z
      .string()
      .trim()
      .max(500, 'description must not exceed 500 characters')
      .nullable()
      .optional(),
    contactNumber: z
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
      .optional(),
    logoUrl: z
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
      .optional(),
    category: z
      .enum(BUSINESS_CATEGORIES, {
        message: 'category must be a valid business category',
      })
      .optional(),
    city: optionalCollapsedText('city', 2, 100),
    locality: optionalCollapsedText('locality', 2, 100),
    address: optionalCollapsedText('address', 2, 250),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one updatable field is required',
  });
