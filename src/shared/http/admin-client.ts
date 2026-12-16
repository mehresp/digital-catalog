'use client';

export class AdminApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly retryAfterSeconds?: number;

  constructor(message: string, status: number, code: string, retryAfterSeconds?: number) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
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
  });

  if (response.status === 204) {
    return { data: undefined as T };
  }

  const payload = (await response.json().catch(() => null)) as {
    data?: T;
    meta?: Record<string, unknown>;
    error?: { code?: string; message?: string };
  } | null;

  if (!response.ok) {
    const retryAfterHeader = response.headers.get('Retry-After');
    const retryAfterSeconds = retryAfterHeader ? Number(retryAfterHeader) : undefined;
    throw new AdminApiClientError(
      payload?.error?.message ?? 'خطایی در ارتباط با سرور رخ داد.',
      response.status,
      payload?.error?.code ?? 'UNKNOWN_ERROR',
      Number.isFinite(retryAfterSeconds) ? retryAfterSeconds : undefined,
    );
  }

  return {
    data: (payload?.data ?? undefined) as T,
    meta: payload?.meta,
  };
}
