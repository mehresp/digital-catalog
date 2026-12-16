import { NextResponse } from 'next/server';
import { ZodError, type z } from 'zod';
import { logger } from '@/infrastructure/logging/logger';
import {
  BadRequestError,
  DomainError,
  RateLimitError,
  ValidationError,
} from '@/shared/errors/domain-error';

export function okJson<T>(
  data: T,
  meta?: Record<string, unknown>,
  status = 200,
): NextResponse {
  return NextResponse.json(
    meta ? { data, meta } : { data },
    { status },
  );
}

export function noContent(): NextResponse {
  return new NextResponse(null, { status: 204 });
}

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof DomainError) {
    const headers: Record<string, string> = {};
    if (error instanceof RateLimitError) {
      headers['Retry-After'] = String(error.retryAfterSeconds);
    }

    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
          details: error.details ?? [],
        },
      },
      { status: error.statusCode, headers },
    );
  }

  if (error instanceof ZodError) {
    const details = error.issues.map((issue) => ({
      field: issue.path.join('.') || undefined,
      message: issue.message,
    }));

    return NextResponse.json(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'اطلاعات واردشده معتبر نیست.',
          details,
        },
      },
      { status: 422 },
    );
  }

  if (error instanceof SyntaxError) {
    return NextResponse.json(
      {
        error: {
          code: 'BAD_REQUEST',
          message: 'بدنه JSON درخواست نامعتبر است.',
          details: [],
        },
      },
      { status: 400 },
    );
  }

  const errMessage = error instanceof Error ? error.message : String(error);
  logger.error('Unhandled API error', { error: errMessage });

  return NextResponse.json(
    {
      error: {
        code: 'INTERNAL_ERROR',
        message: 'خطای داخلی سرور رخ داد.',
        details: [],
      },
    },
    { status: 500 },
  );
}

export async function parseJsonBody<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    throw new BadRequestError('بدنه JSON درخواست نامعتبر یا ناقص است.');
  }

  const parsed = schema.safeParse(rawBody);
  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => ({
      field: issue.path.join('.') || undefined,
      message: issue.message,
    }));
    throw new ValidationError('اطلاعات واردشده معتبر نیست.', details);
  }

  return parsed.data;
}
