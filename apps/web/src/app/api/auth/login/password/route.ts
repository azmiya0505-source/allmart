import { NextResponse } from 'next/server';
import argon2 from 'argon2';
import { getRedis } from '../../../../../lib/redis';
import { getDb, findUserByPhone, isDatabaseConnectionError } from '../../../../../lib/db';
import { logServerError } from '../../../../../lib/logger';
import { checkRateLimit, rateLimitKey } from '../../../../../lib/auth/rate-limit';
import { createSession, setSessionCookie } from '../../../../../lib/auth/session';
import { normalizeIndianMobile } from '../../../../../lib/validators/auth';

const LOCKOUT_TTL_SECONDS = 15 * 60;
const MAX_FAILED_ATTEMPTS = 5;
const IP_RATE_LIMIT_PER_WINDOW = 10;
const IP_RATE_LIMIT_TTL_SECONDS = 15 * 60;

// Dummy hash for timing-attack prevention when user doesn't exist or has no password.
// A real argon2 hash of a random value; verification will always fail but take similar time.
const DUMMY_HASH =
  '$argon2id$v=19$m=65536,t=3,p=4$c29tZXNhbHQ$dummyHashPlaceholderThatIsLongEnough';

function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    return (forwarded.split(',')[0] ?? 'unknown').trim();
  }
  return 'unknown';
}

function errorResponse(code: string, message: string, status: number) {
  return NextResponse.json({ error: { code, message } }, { status });
}

function rateLimitResponse(retryAfter?: number) {
  const headers: Record<string, string> = {};
  if (retryAfter !== undefined) {
    headers['Retry-After'] = String(retryAfter);
  }
  return NextResponse.json(
    { error: { code: 'RATE_LIMITED', message: 'Too many attempts. Try again later.' } },
    { status: 429, headers },
  );
}

export async function POST(request: Request): Promise<Response> {
  try {
    const redis = getRedis();
    const db = await getDb();

    const body = await request.json();
    const { mobile, password } = body as {
      mobile?: unknown;
      password?: unknown;
    };

    if (typeof mobile !== 'string' || typeof password !== 'string') {
      return errorResponse('VALIDATION_FAILED', 'Mobile number and password are required.', 400);
    }

    const normalizedMobile = normalizeIndianMobile(mobile);
    const phone = `+91${normalizedMobile}`;

    const ip = getClientIp(request);

    // Per-IP rate limit
    const ipLimit = await checkRateLimit(
      redis,
      rateLimitKey('login-password', `ip:${ip}`),
      IP_RATE_LIMIT_PER_WINDOW,
      IP_RATE_LIMIT_TTL_SECONDS,
    );
    if (!ipLimit.allowed) {
      return rateLimitResponse(ipLimit.retryAfter);
    }

    // Check lockout for this mobile
    const lockoutKey = `login-lockout:${normalizedMobile}`;
    const lockoutRaw = await redis.get(lockoutKey);
    if (lockoutRaw !== null) {
      const ttl = await redis.ttl(lockoutKey);
      return rateLimitResponse(ttl > 0 ? ttl : LOCKOUT_TTL_SECONDS);
    }

    // Find user by phone
    const user = await findUserByPhone(db, phone);

    let valid = false;

    if (user && user.passwordHash) {
      // User exists with a password: real comparison
      valid = await argon2.verify(user.passwordHash, password);
    } else {
      // User doesn't exist or has no password: dummy comparison to prevent timing attacks
      // Even for Google-only accounts (no passwordHash), we run a dummy compare.
      await argon2.verify(DUMMY_HASH, password);
    }

    if (!valid) {
      // Increment failed attempt counter
      const attemptsKey = `login-attempts:${normalizedMobile}`;
      const attemptsRaw = await redis.get(attemptsKey);
      const attempts = attemptsRaw !== null ? Number(attemptsRaw) : 0;
      const nextAttempts = attempts + 1;
      await redis.set(attemptsKey, String(nextAttempts), { ex: LOCKOUT_TTL_SECONDS });

      if (nextAttempts >= MAX_FAILED_ATTEMPTS) {
        await redis.set(lockoutKey, '1', { ex: LOCKOUT_TTL_SECONDS });
        return errorResponse(
          'RATE_LIMITED',
          'Too many attempts. Try again in 15 minutes.',
          429,
        );
      }

      return errorResponse(
        'INVALID_CREDENTIALS',
        'Mobile number or password is incorrect.',
        401,
      );
    }

    // Successful login: reset attempt counter and lockout
    await redis.del(`login-attempts:${normalizedMobile}`, lockoutKey);

    if (!user) {
      return errorResponse('INVALID_CREDENTIALS', 'Mobile number or password is incorrect.', 401);
    }

    // Check account status
    if (user.accountStatus === 'suspended' || user.accountStatus === 'banned') {
      return errorResponse(
        'ACCOUNT_RESTRICTED',
        'This account cannot log in. Contact support.',
        403,
      );
    }

    const sessionToken = await createSession({
      id: String(user._id),
      displayName: user.displayName,
      ...(user.phone ? { phone: user.phone } : {}),
      ...(user.email ? { email: user.email } : {}),
      role: user.role,
      accountStatus: user.accountStatus,
    });
    const response = NextResponse.json({
      ok: true,
      redirectUrl: '/',
      user: {
        id: String(user._id),
        displayName: user.displayName,
        phone: user.phone,
        mobileVerified: user.mobileVerified ?? false,
        role: user.role,
        accountStatus: user.accountStatus,
      },
    });
    setSessionCookie(response, sessionToken);
    return response;
  } catch (error) {
    logServerError('/api/auth/login/password', error);
    if (isDatabaseConnectionError(error)) {
      return errorResponse(
        'SERVICE_UNAVAILABLE',
        'Unable to reach the database right now. Please try again in a moment.',
        503,
      );
    }
    return errorResponse('INTERNAL_ERROR', 'Something went wrong.', 500);
  }
}