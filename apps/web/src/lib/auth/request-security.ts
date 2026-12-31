import { NextResponse } from 'next/server';
import { getRedis } from '../redis';
import { checkRateLimit, rateLimitKey } from './rate-limit';

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    return (forwarded.split(',')[0] ?? 'unknown').trim();
  }
  return 'unknown';
}

/**
 * Verifies same-origin for state-changing requests (POST/PATCH/DELETE) when Origin is provided.
 */
export function verifySameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) {
    return true;
  }

  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  if (!host) {
    return false;
  }

  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host === host;
  } catch {
    return false;
  }
}

export function accountErrorJson(
  code: string,
  message: string,
  status: number,
  fields?: Readonly<Record<string, string>>,
  headers?: Record<string, string>,
): NextResponse {
  return NextResponse.json(
    { ok: false, code, message, ...(fields ? { fields } : {}) },
    { status, ...(headers ? { headers } : {}) },
  );
}

/**
 * Enforces per-user and per-IP rate limiting on account write endpoints.
 */
export async function enforceAccountRateLimit(
  request: Request,
  userId: string,
  action: string,
  limit = 20,
  windowSeconds = 15 * 60,
): Promise<NextResponse | null> {
  const redis = getRedis();
  const ip = getClientIp(request);

  const userCheck = await checkRateLimit(
    redis,
    rateLimitKey(`acct-${action}`, `user:${userId}`),
    limit,
    windowSeconds,
  );
  if (!userCheck.allowed) {
    const retry = userCheck.retryAfter ?? windowSeconds;
    return accountErrorJson(
      'RATE_LIMITED',
      'Too many attempts. Try again later.',
      429,
      undefined,
      { 'Retry-After': String(retry) },
    );
  }

  const ipCheck = await checkRateLimit(
    redis,
    rateLimitKey(`acct-${action}`, `ip:${ip}`),
    limit * 2,
    windowSeconds,
  );
  if (!ipCheck.allowed) {
    const retry = ipCheck.retryAfter ?? windowSeconds;
    return accountErrorJson(
      'RATE_LIMITED',
      'Too many attempts. Try again later.',
      429,
      undefined,
      { 'Retry-After': String(retry) },
    );
  }

  return null;
}
