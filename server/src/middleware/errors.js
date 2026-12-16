import { ZodError } from 'zod';
import mongoose from 'mongoose';
import { ApiError } from '../utils/ApiError.js';
import { logger } from '../config/logger.js';
import { env } from '../config/env.js';

export function notFound(req, _res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl.split('?')[0]}`));
}

export function errorHandler(err, req, res, _next) {
  let status = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'Something went wrong on our side. Please try again.';
  let details;

  if (err instanceof ApiError) {
    ({ status, code, message, details } = err);
  } else if (err instanceof ZodError) {
    status = 400; code = 'VALIDATION_ERROR'; message = 'Some fields need attention';
    details = err.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
  } else if (err instanceof mongoose.Error.ValidationError) {
    status = 400; code = 'VALIDATION_ERROR'; message = 'Some fields need attention';
    details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
  } else if (err instanceof mongoose.Error.CastError) {
    status = 400; code = 'BAD_REQUEST'; message = `Invalid value for ${err.path}`;
  } else if (err?.code === 11000) {
    status = 409; code = 'DUPLICATE';
    const field = Object.keys(err.keyPattern || {})[0] || 'value';
    message = `That ${field} is already in use`;
  } else if (err?.type === 'entity.too.large') {
    status = 413; code = 'PAYLOAD_TOO_LARGE'; message = 'Request is too large';
  } else if (err instanceof SyntaxError && 'body' in err) {
    status = 400; code = 'BAD_JSON'; message = 'Request body is not valid JSON';
  } else if (err?.message === 'Origin not allowed') {
    status = 403; code = 'CORS'; message = 'Origin not allowed';
  }

  if (status >= 500) logger.error({ err, reqId: req.id }, 'Unhandled error');

  const body = { success: false, error: { code, message, requestId: req.id } };
  if (details) body.error.details = details;
  if (!env.isProd && status >= 500) body.error.stack = err?.stack;
  res.status(status).json(body);
}
