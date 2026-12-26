export class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR', details = undefined) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

export const badRequest = (message, code = 'BAD_REQUEST', details) =>
  new AppError(message, 400, code, details);

export const unauthorized = (message = 'Authentication required', code = 'UNAUTHORIZED') =>
  new AppError(message, 401, code);

export const forbidden = (message = 'You do not have permission to perform this action', code = 'FORBIDDEN') =>
  new AppError(message, 403, code);

export const notFound = (message = 'Resource not found', code = 'NOT_FOUND') =>
  new AppError(message, 404, code);

export const conflict = (message = 'Conflict detected', code = 'CONFLICT', details) =>
  new AppError(message, 409, code, details);

export const tooManyRequests = (message = 'Too many requests, please try again later') =>
  new AppError(message, 429, 'RATE_LIMITED');
