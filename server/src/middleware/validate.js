import { badRequest } from '../utils/errors.js';

export function validate(schema, target = 'body') {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req[target]);
    if (!parsed.success) {
      const issues = parsed.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      return next(badRequest('Validation failed. Please check the submitted fields.', 'VALIDATION_ERROR', issues));
    }
    req[target] = parsed.data;
    next();
  };
}
