import { env } from '@/config/env';
import type { ErrorEnvelope, SuccessEnvelope } from '@/types/api';

import { ApiError, BAD_RESPONSE, NETWORK_ERROR, TIMEOUT } from './errors';
import { tokenStore } from './tokenStore';

const DEFAULT_TIMEOUT_MS = 15_000;

export type QueryValue = string | number | boolean | null | undefined;

export type RequestOptions = {
  params?: Record<string, QueryValue>;
  body?: unknown;
  signal?: AbortSignal;
  timeoutMs?: number;
  idempotencyKey?: string;
};

export type ApiResult<T, M> = { data: T; meta: M | undefined };

/** Absolute request URL; empty, null and undefined parameters are left out. */
export function buildUrl(path: string, params?: Record<string, QueryValue>): string {
  const url = new URL(`${env.apiBaseUrl}${path}`, window.location.origin);
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value === null || value === undefined || value === '') continue;
    url.searchParams.set(key, String(value));
  }
  return url.toString();
}

function isEnvelope(value: unknown): value is SuccessEnvelope<unknown> | ErrorEnvelope {
  return typeof value === 'object' && value !== null && 'success' in value;
}

/**
 * The one place that talks HTTP (FRONTEND_STRUCTURE.md §11.1): builds the URL, sends the client
 * headers, enforces a timeout, unwraps the envelope and turns every failure into an `ApiError`
 * that carries the request id for support. Token refresh on 401 belongs to milestone SF-2.
 */
export async function apiRequest<T, M = unknown>(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  options: RequestOptions = {},
): Promise<ApiResult<T, M>> {
  const requestId = crypto.randomUUID();
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Client': 'storefront',
    'X-Request-Id': requestId,
  };
  const token = tokenStore.get();
  if (token !== null) headers.Authorization = `Bearer ${token}`;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.idempotencyKey !== undefined) headers['Idempotency-Key'] = options.idempotencyKey;

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const onCallerAbort = (): void => controller.abort();
  if (options.signal?.aborted) controller.abort();
  options.signal?.addEventListener('abort', onCallerAbort, { once: true });

  let response: Response;
  try {
    response = await fetch(buildUrl(path, options.params), {
      method,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: controller.signal,
      // The refresh cookie is scoped to the auth paths; only those requests carry credentials.
      credentials: path.startsWith('/auth') ? 'include' : 'omit',
    });
  } catch (error) {
    // The caller cancelled (a query was superseded): hand the abort back untouched.
    if (options.signal?.aborted && !timedOut) throw error;
    throw new ApiError(
      timedOut
        ? { status: 0, code: TIMEOUT, message: 'The request took too long.', requestId }
        : { status: 0, code: NETWORK_ERROR, message: 'Could not reach the server.', requestId },
    );
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', onCallerAbort);
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    payload = undefined;
  }

  if (isEnvelope(payload) && payload.success === false) {
    throw new ApiError({
      status: response.status,
      code: payload.error.code,
      message: payload.error.message,
      details: payload.error.details,
      requestId: payload.requestId,
    });
  }
  if (!response.ok || !isEnvelope(payload) || payload.success !== true) {
    throw new ApiError({
      status: response.status,
      code: BAD_RESPONSE,
      message: 'The server sent an unexpected answer.',
      requestId: response.headers.get('x-request-id') ?? requestId,
    });
  }
  return { data: payload.data as T, meta: payload.meta as M | undefined };
}

export const api = {
  get: <T, M = unknown>(path: string, options?: Omit<RequestOptions, 'body'>) =>
    apiRequest<T, M>('GET', path, options),
};
