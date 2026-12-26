import { Prisma } from '@prisma/client';
import { AppError } from '../utils/errors.js';
import { sendError } from '../utils/response.js';
import { env } from '../config/env.js';

export function notFoundHandler(req, res) {
  return sendError(res, {
    statusCode: 404,
    code: 'ROUTE_NOT_FOUND',
    message: `API endpoint ${req.method} ${req.originalUrl} does not exist`,
  });
}

export function errorHandler(err, req, res, _next) {
  // Operational AppError
  if (err instanceof AppError) {
    return sendError(res, {
      statusCode: err.statusCode,
      code: err.code,
      message: err.message,
      details: err.details,
    });
  }

  // Malformed JSON body
  if (err.type === 'entity.parse.failed') {
    return sendError(res, {
      statusCode: 400,
      code: 'INVALID_JSON',
      message: 'Malformed JSON in request body',
    });
  }

  // Prisma known request errors
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      const fields = Array.isArray(err.meta?.target) ? err.meta.target.join(', ') : 'unique field';
      return sendError(res, {
        statusCode: 409,
        code: 'DUPLICATE_RECORD',
        message: `A record with this ${fields} already exists`,
      });
    }
    if (err.code === 'P2025') {
      return sendError(res, {
        statusCode: 404,
        code: 'RECORD_NOT_FOUND',
        message: 'Requested record was not found',
      });
    }
    if (err.code === 'P2003') {
      return sendError(res, {
        statusCode: 400,
        code: 'INVALID_REFERENCE',
        message: 'Referenced record does not exist or cannot be modified',
      });
    }
  }

  if (err instanceof Prisma.PrismaClientValidationError) {
    return sendError(res, {
      statusCode: 400,
      code: 'DATABASE_VALIDATION_ERROR',
      message: 'Invalid data format supplied for database operation',
    });
  }

  // Log unexpected errors server-side ONLY (never leak stack traces or secrets to client)
  if (env.NODE_ENV !== 'test') {
    console.error(`[ERROR] ${req.method} ${req.originalUrl}:`, err.message);
  }

  return sendError(res, {
    statusCode: 500,
    code: 'INTERNAL_SERVER_ERROR',
    message: 'An unexpected error occurred. Please try again later.',
  });
}
