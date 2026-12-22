import { HttpError } from '../utils/httpError.js';

/** validate(zodSchema, 'body' | 'query' | 'params') */
export const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    const first = result.error.issues[0];
    return next(new HttpError(400, 'validation_error', `${first.path.join('.') || 'request'}: ${first.message}`));
  }
  req[source] = result.data;
  next();
};
