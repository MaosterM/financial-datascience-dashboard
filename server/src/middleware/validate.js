import { z } from 'zod';
import { AppError } from '../errors.js';

/**
 * Check the request body against a zod schema. Handlers after this one get
 * the parsed version, which holds only the fields the schema names.
 */
export function validateBody(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body ?? {});

    if (!result.success) {
      throw new AppError(
        422,
        'validation_failed',
        'Some fields are not valid',
        z.flattenError(result.error).fieldErrors,
      );
    }

    req.body = result.data;
    next();
  };
}
