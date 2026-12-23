import { NextResponse } from 'next/server';
import argon2 from 'argon2';
import { getRedis } from '../../../../lib/redis';
import {
  createUser,
  ensureUserIndexes,
  findUserByEmail,
  findUserByPhone,
  getDb,
  isDatabaseConnectionError,
  isDuplicateKeyError,
  toSafeUser,
} from '../../../../lib/db';
import { logServerError } from '../../../../lib/logger';
import { checkRateLimit, rateLimitKey } from '../../../../lib/auth/rate-limit';
import {
  normalizeIndianMobile,
  validateRegisterForm,
  type RegisterFormValues,
} from '../../../../lib/validators/auth';

const REGISTER_IP_LIMIT = 10;
const REGISTER_MOBILE_LIMIT = 5;
const REGISTER_WINDOW_SECONDS = 15 * 60;
const SESSION_COOKIE_NAME = 'allmart_session';
const SESSION_TTL_SECONDS = 15 * 60;

function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    return (forwarded.split(',')[0] ?? 'unknown').trim();
  }
  return 'unknown';
}

function errorResponse(
  code: string,
  message: string,
  status: number,
  fields?: Record<string, string>,
) {
  return NextResponse.json(
    { error: { code, message, ...(fields ? { fields } : {}) } },
    { status },
  );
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

function setSessionCookie(response: NextResponse, token: string): void {
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
}

/**
 * Single-step Sign Up endpoint (no OTP).
 * Validates inputs, enforces per-IP and per-mobile rate limits, checks uniqueness,
 * hashes password with argon2id, creates user with `mobileVerified: false`, and sets session cookie.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    const body = (await request.json()) as Partial<Record<keyof RegisterFormValues, unknown>>;

    const values: RegisterFormValues = {
      fullName: typeof body.fullName === 'string' ? body.fullName.trim() : '',
      mobile: typeof body.mobile === 'string' ? normalizeIndianMobile(body.mobile) : '',
      email: typeof body.email === 'string' ? body.email.trim().toLowerCase() : '',
      password: typeof body.password === 'string' ? body.password : '',
      termsAccepted: body.termsAccepted === true,
    };

    const fieldErrors = validateRegisterForm(values);
    if (Object.keys(fieldErrors).length > 0) {
      return errorResponse(
        'VALIDATION_FAILED',
        'Please fix the highlighted fields.',
        400,
        fieldErrors,
      );
    }

    const redis = getRedis();
    const ip = getClientIp(request);

    const ipLimit = await checkRateLimit(
      redis,
      rateLimitKey('register', `ip:${ip}`),
      REGISTER_IP_LIMIT,
      REGISTER_WINDOW_SECONDS,
    );
    if (!ipLimit.allowed) {
      return rateLimitResponse(ipLimit.retryAfter);
    }

    const mobileLimit = await checkRateLimit(
      redis,
      rateLimitKey('register', `mobile:${values.mobile}`),
      REGISTER_MOBILE_LIMIT,
      REGISTER_WINDOW_SECONDS,
    );
    if (!mobileLimit.allowed) {
      return rateLimitResponse(mobileLimit.retryAfter);
    }

    const db = await getDb();
    await ensureUserIndexes(db);

    const phone = `+91${values.mobile}`;
    const existingPhone = await findUserByPhone(db, phone);
    if (existingPhone) {
      return errorResponse(
        'ALREADY_EXISTS',
        'This mobile number is already registered. Please log in.',
        409,
        { mobile: 'mobileAlreadyRegistered' },
      );
    }

    if (values.email !== '') {
      const existingEmail = await findUserByEmail(db, values.email);
      if (existingEmail) {
        return errorResponse(
          'ALREADY_EXISTS',
          'This email address is already registered. Please log in.',
          409,
          { email: 'emailAlreadyRegistered' },
        );
      }
    }

    const passwordHash = await argon2.hash(values.password, { type: argon2.argon2id });

    let user;
    try {
      user = await createUser(db, {
        displayName: values.fullName,
        phone,
        ...(values.email !== '' ? { email: values.email } : {}),
        passwordHash,
      });
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        return errorResponse(
          'ALREADY_EXISTS',
          'This mobile number or email is already registered. Please log in.',
          409,
        );
      }
      throw error;
    }

    const sessionToken = crypto.randomUUID();
    const response = NextResponse.json(
      {
        ok: true,
        user: toSafeUser(user),
      },
      { status: 201 },
    );
    setSessionCookie(response, sessionToken);
    return response;
  } catch (error) {
    logServerError('/api/auth/register', error);

    if (isDatabaseConnectionError(error)) {
      return errorResponse(
        'SERVICE_UNAVAILABLE',
        'Unable to reach the database right now. Please try again in a moment.',
        503,
      );
    }

    return errorResponse('INTERNAL_ERROR', 'Something went wrong. Please try again.', 500);
  }
}
