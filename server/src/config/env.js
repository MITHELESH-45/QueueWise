import { z } from 'zod';

const NODE_ENV_VALUES = ['development', 'test', 'production'];

function parsePort(value) {
  if (value === undefined || value === '') {
    return 5000;
  }

  if (typeof value === 'number') {
    return value;
  }

  if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
    return Number(value.trim());
  }

  return Number.NaN;
}

function isValidExactOrigin(origin) {
    if (!origin || origin.includes('*') || origin.toLowerCase() === 'null') {
      return false;
    }

    try {
      const parsed = new URL(origin);
      const isHttpOrHttps = parsed.protocol === 'http:' || parsed.protocol === 'https:';
      return isHttpOrHttps && parsed.origin === origin;
    } catch {
      return false;
    }
  }

  const envSchema = z
    .object({
      NODE_ENV: z.enum(NODE_ENV_VALUES).default('development'),
      PORT: z.preprocess(
        parsePort,
        z
          .number({ message: 'PORT must be an integer between 1 and 65535' })
          .int('PORT must be an integer between 1 and 65535')
          .min(1, 'PORT must be an integer between 1 and 65535')
          .max(65535, 'PORT must be an integer between 1 and 65535')
      ),
      MONGODB_URI: z
        .string({ message: 'MONGODB_URI is required' })
        .min(1, 'MONGODB_URI is required')
        .refine(
            (uri) => !/\s/.test(uri),
              'MONGODB_URI must not contain whitespace'
      )
      .refine(
                (uri) => /^mongodb(\+srv)?:\/\/\S+$/.test(uri),
                'MONGODB_URI must be a valid mongodb:// or mongodb+srv:// URI'
              ),
    JWT_SECRET: z
      .string({ message: 'JWT_SECRET is required' })
      .refine(
        (secret) => secret === secret.trim(),
        'JWT_SECRET must not have leading or trailing whitespace'
      )
      .refine(
        (secret) => Buffer.byteLength(secret, 'utf8') >= 32,
        'JWT_SECRET must contain at least 32 UTF-8 bytes'
      ),
      ALLOWED_ORIGINS: z
        .string({ message: 'ALLOWED_ORIGINS is required' })
        .trim()
        .min(1, 'ALLOWED_ORIGINS is required')
        .transform((raw) => raw.split(',').map((item) => item.trim()))
        .refine(
          (origins) => origins.length > 0 && origins.every(isValidExactOrigin),
          'ALLOWED_ORIGINS must contain comma-separated exact HTTP(S) origins without paths or wildcards'
        ),
  })
  .superRefine((data, ctx) => {
          if (data.NODE_ENV === 'production') {
            const hasNonHttps = data.ALLOWED_ORIGINS.some((origin) => !origin.startsWith('https://'));
            if (hasNonHttps) {
              ctx.addIssue({
                code: 'custom',
                path: ['ALLOWED_ORIGINS'],
                message: 'ALLOWED_ORIGINS must use HTTPS origins in production',
              });
            }
          }
        });

/**
 * Validates and returns the runtime environment configuration.
 * Reads from the provided source (defaults to process.env) only when called.
 *
 * @param {Record<string, string | undefined>} [source=process.env]
 * @returns {{
 *   NODE_ENV: 'development' | 'test' | 'production',
 *   PORT: number,
 *   MONGODB_URI: string,
 *   JWT_SECRET: string,
 *   ALLOWED_ORIGINS: string[]
 * }}
 */
export function readEnv(source = process.env) {
  const input = {
    NODE_ENV: source.NODE_ENV === '' ? undefined : source.NODE_ENV,
    PORT: source.PORT,
    MONGODB_URI: source.MONGODB_URI,
    JWT_SECRET: source.JWT_SECRET,
    ALLOWED_ORIGINS: source.ALLOWED_ORIGINS,
  };

  const result = envSchema.safeParse(input);

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `- ${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('\n');

    throw new Error(`Invalid environment configuration:\n${details}`);
  }

  return result.data;
}
