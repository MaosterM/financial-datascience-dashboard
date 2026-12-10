import { AppError } from '../errors.js';

function send(res, status, error) {
  res.status(status).json({ error: { ...error, requestId: res.req.id } });
}

/** Runs when no route matched the request. */
export function notFound(req, res) {
  send(res, 404, { code: 'not_found', message: 'Route not found' });
}

/**
 * The one place errors become responses. Express calls it when a handler
 * throws, or when an async handler's promise rejects.
 */
// eslint-disable-next-line no-unused-vars -- Express needs all four arguments
export function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    return send(res, err.status, {
      code: err.code,
      message: err.message,
      ...(err.details && { details: err.details }),
    });
  }

  if (err.type === 'entity.parse.failed') {
    return send(res, 400, {
      code: 'invalid_json',
      message: 'Request body is not valid JSON',
    });
  }

  if (err.type === 'entity.too.large') {
    return send(res, 413, {
      code: 'payload_too_large',
      message: 'Request body is too large',
    });
  }

  req.log.error({ err }, 'Unhandled error');
  send(res, 500, {
    code: 'internal_error',
    message: 'Something went wrong',
  });
}
