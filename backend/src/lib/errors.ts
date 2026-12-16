export type ErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "PAYLOAD_TOO_LARGE"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "RATE_LIMITED"
  | "INTERNAL"
  | "UNAVAILABLE";

export const STATUS_BY_CODE: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  PAYLOAD_TOO_LARGE: 413,
  UNSUPPORTED_MEDIA_TYPE: 415,
  RATE_LIMITED: 429,
  INTERNAL: 500,
  UNAVAILABLE: 503,
};

/** An error that is safe to show to the client: code, message and details are public. */
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly details?: unknown;

  constructor(code: ErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = STATUS_BY_CODE[code];
    this.details = details;
  }
}

export const validationError = (message = "Invalid request", details?: unknown) =>
  new AppError("VALIDATION_ERROR", message, details);
export const unauthenticated = (message = "Authentication required") =>
  new AppError("UNAUTHENTICATED", message);
export const forbidden = (message = "You do not have permission to do this") =>
  new AppError("FORBIDDEN", message);
export const notFound = (message = "Not found") => new AppError("NOT_FOUND", message);
export const conflict = (message = "Conflict", details?: unknown) =>
  new AppError("CONFLICT", message, details);
export const payloadTooLarge = (message = "Payload too large") =>
  new AppError("PAYLOAD_TOO_LARGE", message);
export const unsupportedMediaType = (message = "Unsupported media type") =>
  new AppError("UNSUPPORTED_MEDIA_TYPE", message);
export const rateLimited = (message = "Too many requests") => new AppError("RATE_LIMITED", message);
export const unavailable = (message = "Service unavailable") =>
  new AppError("UNAVAILABLE", message);
