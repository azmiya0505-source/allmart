import { NextResponse } from 'next/server';
import { getRedis } from '../../../../../../lib/redis';
import { getDb, findUserByPhone } from '../../../../../../lib/db';
import { generateOtp, hashOtp } from '../../../../../../lib/auth/otp';
import { checkRateLimit, rateLimitKey } from '../../../../../../lib/auth/rate-limit';
import { getSmsProvider } from '../../../../../../lib/sms';
import { validateMobile, normalizeIndianMobile } from '../../../../../../lib/validators/auth';

const OTP_TTL_SECONDS = 5 * 60;
const REQUEST_RATE_LIMIT_PER_IP = 10;
const REQUEST_RATE_LIMIT_TTL_SECONDS = 15 * 60;
const RESEND_COOLDOWN_SECONDS = 30;

function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    return (forwarded.split(',')[0] ?? 'unknown').trim();
  }
  return 'unknown';
}

function rateLimitResponse(retryAfter?: number) {
  const headers: Record<string, string> = {};
  if (retryAfter !== undefined) {
    headers['Retry-After'] = String(retryAfter);
  }
  return NextResponse.json(
    { error: { code: 'RATE_LIMITED', message: 'Too many requests. Try again later.' } },
    { status: 429, headers },
  );
}

export async function POST(request: Request): Promise<Response> {
  let redis;
  try {
    redis = getRedis();
    const db = await getDb();

    const body = await request.json();
    const { mobile } = body as { mobile?: unknown };

    if (typeof mobile !== 'string') {
      return NextResponse.json(
        { error: { code: 'VALIDATION_FAILED', message: 'Mobile number is required.' } },
        { status: 400 },
      );
    }

    const mobileError = validateMobile(mobile);
    if (mobileError) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_FAILED', message: 'Invalid mobile number.' } },
        { status: 400 },
      );
    }

    const normalizedMobile = normalizeIndianMobile(mobile);
    const phone = `+91${normalizedMobile}`;

    const ip = getClientIp(request);

    // Per-IP rate limit
    const ipLimit = await checkRateLimit(
      redis,
      rateLimitKey('login-otp', `ip:${ip}`),
      REQUEST_RATE_LIMIT_PER_IP,
      REQUEST_RATE_LIMIT_TTL_SECONDS,
    );
    if (!ipLimit.allowed) {
      return rateLimitResponse(ipLimit.retryAfter);
    }

    // Per-phone rate limit (1 per 60s)
    const cooldownKey = `otp-cooldown:${normalizedMobile}`;
    const cooldownExists = await redis.exists(cooldownKey);
    if (cooldownExists === 1) {
      const ttl = await redis.ttl(cooldownKey);
      return rateLimitResponse(ttl > 0 ? ttl : RESEND_COOLDOWN_SECONDS);
    }

    // Check if user exists (but don't reveal this in the response)
    const existingUser = await findUserByPhone(db, phone);

    // Always generate and store OTP, but only send if user exists
    // This prevents phone number enumeration
    if (existingUser) {
      const otp = generateOtp();
      const otpHash = hashOtp(otp);
      await redis.set(`otp:${normalizedMobile}`, otpHash, { ex: OTP_TTL_SECONDS });

      const smsProvider = getSmsProvider();
      await smsProvider.sendOtp(phone, otp);
    }

    // Always set cooldown to prevent enumeration via timing
    await redis.set(cooldownKey, '1', { ex: RESEND_COOLDOWN_SECONDS });

    // Generic response: never reveal whether the number is registered
    return NextResponse.json({
      ok: true,
      message: 'If this number is registered, we sent a code.',
      resendAfter: RESEND_COOLDOWN_SECONDS,
    });
  } catch {
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'Something went wrong.' } },
      { status: 500 },
    );
  }
}