import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { ApiError } from '../utils/ApiError.js';
import { formatZodErrors } from './validate.js';

function normalizeError(err) {
  if (err instanceof ApiError) {
    return {
      statusCode: err.statusCode,
      message: err.message,
      errors: err.errors,
      operational: true,
    };
  }

  if (err instanceof ZodError) {
    return {
      statusCode: 400,
      message: 'Validation failed',
      errors: formatZodErrors(err),
      operational: true,
    };
  }

  if (err instanceof mongoose.Error.ValidationError) {
    return {
      statusCode: 400,
      message: 'Validation failed',
      errors: Object.values(err.errors).map((item) => ({
        field: item.path,
        message: item.message,
      })),
      operational: true,
    };
  }

  if (err instanceof mongoose.Error.CastError) {
    return {
      statusCode: 400,
      message: 'Validation failed',
      errors: [{ field: err.path, message: 'Invalid value' }],
      operational: true,
    };
  }

  if (err?.code === 11000) {
    const field = Object.keys(err.keyPattern ?? {})[0] ?? 'value';
    return {
      statusCode: 409,
      message: 'Duplicate value',
      errors: [{ field, message: 'Already exists' }],
      operational: true,
    };
  }

  if (err?.type === 'entity.parse.failed') {
    return {
      statusCode: 400,
      message: 'Validation failed',
      errors: [{ field: 'body', message: 'Request body must be valid JSON' }],
      operational: true,
    };
  }

  if (err?.type === 'entity.too.large') {
    return {
      statusCode: 413,
      message: 'Request body is too large',
      errors: [],
      operational: true,
    };
  }

  return {
    statusCode: 500,
    message: 'Internal server error',
    errors: [],
    operational: false,
  };
}

export function errorHandler({ logger }) {
  return (err, req, res, next) => {
    if (res.headersSent) {
      next(err);
      return;
    }

    const normalized = normalizeError(err);

    if (normalized.operational) {
      logger.warn(
        { statusCode: normalized.statusCode, method: req.method, path: req.path },
        normalized.message,
      );
    } else {
      logger.error(
        { name: err?.name, code: err?.code, method: req.method, path: req.path },
        'Unhandled error',
      );
    }

    res.status(normalized.statusCode).json({
      success: false,
      message: normalized.message,
      errors: normalized.errors,
    });
  };
}
