import { HttpError } from '../utils/httpError.js';
import { logger } from '../utils/logger.js';

export function notFound(_req, _res, next) {
  next(new HttpError(404, 'not_found', 'Route not found.'));
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  if (err?.type === 'entity.parse.failed') err = new HttpError(400, 'invalid_json', 'Malformed JSON body.');
  if (err?.type === 'entity.too.large') err = new HttpError(413, 'payload_too_large', 'Request body is too large.');
  const known = err instanceof HttpError;
  const status = known ? err.status : 500;
  if (!known || status >= 500) logger.error('request_failed', { path: req.path, method: req.method, error: err?.message });
  res.status(status).json({
    error: { code: known ? err.code : 'internal_error', message: known ? err.message : 'Something went wrong. Please try again.' },
  });
}
