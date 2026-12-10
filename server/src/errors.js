/**
 * An error we expect and want the client to see, such as "email already
 * registered". `status` is the HTTP status code, `code` a short stable name
 * a client can check, and `details` optional extra data, such as which
 * fields failed validation.
 *
 * Anything thrown that is not an AppError is treated as a bug: it is logged
 * in full and the client only sees a generic 500.
 */
export class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}
