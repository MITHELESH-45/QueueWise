import { AppError } from '../utils/appError.js';

/**
 * Validates req[source] against a Zod schema and replaces it with the parsed data.
 *
 * @param {import('zod').ZodTypeAny} schema
 * @param {'body' | 'query' | 'params'} [source='body']
 * @returns {import('express').RequestHandler}
 */
export function validate(schema, source = 'body') {
  return function validateMiddleware(req, _res, next) {
    const result = schema.safeParse(req[source]);

    if (!result.success) {
      const firstIssue = result.error.issues[0];
      const message = firstIssue?.message || 'Validation failed';
      return next(new AppError(400, 'VALIDATION_ERROR', message));
    }

    req[source] = result.data;
    return next();
  };
}
