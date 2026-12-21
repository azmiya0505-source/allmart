import { NextResponse } from 'next/server';
import { getRedis } from '../../../../../lib/redis';
import { compareOtp } from '../../../../../lib/auth/otp';
import {
  validateMobile,
  normalizeIndianMobile,
  validateOtpCode,
} from '../../../../../lib/validators/auth';

const OTP_MAX_ATTEMPTS = 5;
const OTP_ATTEMPTS_TTL_SECONDS = 15 * 60;
const RESET_TOKEN_TTL_SECONDS = 10 * 60;

function errorResponse(code: string, message: string, status: number) {
  return NextResponse.json({ error: { code, message } }, { status });
}

export async function POST(request: Request): Promise<Response> {
  try {
    const redis = getRedis();

    const body = await request.json();
    const { mobile, otp } = body as { mobile?: unknown; otp?: unknown };

    if (typeof mobile !== 'string' || typeof otp !== 'string') {
      return errorResponse('VALIDATION_FAILED', 'Mobile number and OTP are required.', 400);
    }

    const mobileError = validateMobile(mobile);
    if (mobileError) {
      return errorResponse('VALIDATION_FAILED', 'Invalid mobile number.', 400);
    }

    const otpError = validateOtpCode(otp);
    if (otpError) {
      return errorResponse('OTP_INVALID', 'Enter all 6 digits of the verification code.', 400);
    }

    const normalizedMobile = normalizeIndianMobile(mobile);
    const attemptsKey = `forgot-otp-attempts:${normalizedMobile}`;
    const attemptsRaw = await redis.get(attemptsKey);
    const attempts = attemptsRaw !== null ? Number(attemptsRaw) : 0;

    if (attempts >= OTP_MAX_ATTEMPTS) {
      return errorResponse(
        'RATE_LIMITED',
        'Too many wrong attempts. Request a new code to continue.',
        429,
      );
    }

    const storedHash = await redis.get<string>(`forgot-otp:${normalizedMobile}`);
    if (!storedHash) {
      return errorResponse(
        'OTP_EXPIRED',
        'The verification code has expired. Request a new code.',
        400,
      );
    }

    const valid = compareOtp(otp, storedHash);
    if (!valid) {
      const nextAttempts = attempts + 1;
      await redis.set(attemptsKey, String(nextAttempts), { ex: OTP_ATTEMPTS_TTL_SECONDS });
      const remaining = Math.max(0, OTP_MAX_ATTEMPTS - nextAttempts);
      if (remaining === 0) {
        return errorResponse(
          'RATE_LIMITED',
          'Too many wrong attempts. Request a new code to continue.',
          429,
        );
      }
      return errorResponse('OTP_INVALID', `Incorrect code. ${remaining} attempts remaining.`, 400);
    }

    await redis.del(`forgot-otp:${normalizedMobile}`, attemptsKey);

    const resetToken = crypto.randomUUID();
    await redis.set(`forgot-reset:${normalizedMobile}`, resetToken, { ex: RESET_TOKEN_TTL_SECONDS });

    return NextResponse.json({
      ok: true,
      resetToken,
    });
  } catch {
    return errorResponse('INTERNAL_ERROR', 'Something went wrong.', 500);
  }
}
