export type ErrorCode =
  | 'BAD_REQUEST'
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'CSRF_INVALID'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'PAYLOAD_TOO_LARGE'
  | 'UNSUPPORTED_MEDIA_TYPE'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR';

export interface ErrorDetail {
  field?: string;
  message: string;
}

export class DomainError extends Error {
  public readonly code: ErrorCode;
  public readonly statusCode: number;
  public readonly details?: ErrorDetail[];

  constructor(code: ErrorCode, statusCode: number, message: string, details?: ErrorDetail[]) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

export class ValidationError extends DomainError {
  constructor(message: string, details?: ErrorDetail[]) {
    super('VALIDATION_ERROR', 422, message, details);
  }
}

export class NotFoundError extends DomainError {
  constructor(message = 'منبع موردنظر پیدا نشد.') {
    super('NOT_FOUND', 404, message);
  }
}

export class ConflictError extends DomainError {
  constructor(message = 'تعارض در داده‌های درخواستی وجود دارد.') {
    super('CONFLICT', 409, message);
  }
}

export class UnauthorizedError extends DomainError {
  constructor(message = 'احراز هویت معتبر لازم است.') {
    super('UNAUTHORIZED', 401, message);
  }
}

export class ForbiddenError extends DomainError {
  constructor(message = 'دسترسی مجاز نیست.', code: 'FORBIDDEN' | 'CSRF_INVALID' = 'FORBIDDEN') {
    super(code, 403, message);
  }
}

export class BadRequestError extends DomainError {
  constructor(message = 'ساختار درخواست نامعتبر است.', details?: ErrorDetail[]) {
    super('BAD_REQUEST', 400, message, details);
  }
}

export class PayloadTooLargeError extends DomainError {
  constructor(message = 'حجم فایل ارسالی بیش از حد مجاز است.') {
    super('PAYLOAD_TOO_LARGE', 413, message);
  }
}

export class UnsupportedMediaTypeError extends DomainError {
  constructor(message = 'فرمت یا نوع فایل پشتیبانی نمی‌شود.') {
    super('UNSUPPORTED_MEDIA_TYPE', 415, message);
  }
}

export class RateLimitError extends DomainError {
  public readonly retryAfterSeconds: number;

  constructor(
    retryAfterSeconds: number,
    message = 'تعداد درخواست‌ها بیش از حد مجاز است. لطفاً کمی بعد دوباره تلاش کنید.',
  ) {
    super('RATE_LIMITED', 429, message);
    this.retryAfterSeconds = Math.max(1, Math.ceil(retryAfterSeconds));
  }
}
