'use client';

export interface AdminApiErrorDetail {
  field?: string;
  message: string;
}

export class AdminApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly retryAfterSeconds?: number;
  public readonly details?: AdminApiErrorDetail[];

  constructor(
    message: string,
    status: number,
    code: string,
    retryAfterSeconds?: number,
    details?: AdminApiErrorDetail[],
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
    this.details = details;
  }
}

export async function adminFetch<T>(
  url: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    body?: unknown;
    formData?: FormData;
    csrfToken?: string;
  } = {},
): Promise<{ data: T; meta?: Record<string, unknown> }> {
  const method = options.method ?? 'GET';
  const headers: Record<string, string> = {};

  if (options.csrfToken && method !== 'GET') {
    headers['X-CSRF-Token'] = options.csrfToken;
  }

  let fetchBody: BodyInit | undefined;
  if (options.formData) {
    fetchBody = options.formData;
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    fetchBody = JSON.stringify(options.body);
  }

  const response = await fetch(url, {
    method,
    headers,
    body: fetchBody,
    credentials: 'same-origin',
    cache: 'no-store',
  });

  if (response.status === 204) {
    return { data: undefined as T };
  }

  const payload = (await response.json().catch(() => null)) as {
    data?: T;
    meta?: Record<string, unknown>;
    error?: { code?: string; message?: string; details?: AdminApiErrorDetail[] };
  } | null;

  if (!response.ok) {
    const retryAfterHeader = response.headers.get('Retry-After');
    const retryAfterSeconds = retryAfterHeader ? Number(retryAfterHeader) : undefined;
    const baseMessage = payload?.error?.message ?? 'خطایی در ارتباط با سرور رخ داد.';
    const details = Array.isArray(payload?.error?.details) ? payload.error.details : undefined;
    const detailMessages = (details ?? [])
      .map((d) => d.message?.trim())
      .filter((m): m is string => Boolean(m));
    const fullMessage =
      detailMessages.length > 0 ? `${baseMessage}: ${detailMessages.join(' | ')}` : baseMessage;

    throw new AdminApiClientError(
      fullMessage,
      response.status,
      payload?.error?.code ?? 'UNKNOWN_ERROR',
      Number.isFinite(retryAfterSeconds) ? retryAfterSeconds : undefined,
      details,
    );
  }

  return {
    data: (payload?.data ?? undefined) as T,
    meta: payload?.meta,
  };
}
