import { NextResponse } from 'next/server';
import argon2 from 'argon2';
import { getRedis } from '../../../../../lib/redis';
import { getDb, findUserByPhone, updateUserPassword } from '../../../../../lib/db';
import {
  validateMobile,
  normalizeIndianMobile,
  validatePassword,
} from '../../../../../lib/validators/auth';

function errorResponse(code: string, message: string, status: number) {
  return NextResponse.json({ error: { code, message } }, { status });
}

export async function POST(request: Request): Promise<Response> {
  try {
    const redis = getRedis();
    const db = await getDb();

    const body = await request.json();
    const { mobile, resetToken, newPassword, confirmPassword } = body as {
      mobile?: unknown;
      resetToken?: unknown;
      newPassword?: unknown;
      confirmPassword?: unknown;
    };

    if (
      typeof mobile !== 'string' ||
      typeof resetToken !== 'string' ||
      typeof newPassword !== 'string' ||
      typeof confirmPassword !== 'string'
    ) {
      return errorResponse('VALIDATION_FAILED', 'All fields are required.', 400);
    }

    const mobileError = validateMobile(mobile);
    if (mobileError) {
      return errorResponse('VALIDATION_FAILED', 'Invalid mobile number.', 400);
    }

    const normalizedMobile = normalizeIndianMobile(mobile);
    const passwordError = validatePassword(newPassword, { mobile: normalizedMobile });
    if (passwordError) {
      return errorResponse('VALIDATION_FAILED', 'Password does not meet security requirements.', 400);
    }

    if (newPassword !== confirmPassword) {
      return errorResponse('VALIDATION_FAILED', 'Passwords do not match.', 400);
    }

    const resetKey = `forgot-reset:${normalizedMobile}`;
    const storedToken = await redis.get(resetKey);
    if (!storedToken || storedToken !== resetToken) {
      return errorResponse(
        'TOKEN_EXPIRED',
        'Your reset session has expired. Please start again.',
        400,
      );
    }

    const phone = `+91${normalizedMobile}`;
    const user = await findUserByPhone(db, phone);
    if (!user) {
      return errorResponse('NOT_FOUND', 'No account found for this number.', 404);
    }

    if (user.accountStatus === 'suspended' || user.accountStatus === 'banned') {
      return errorResponse(
        'ACCOUNT_RESTRICTED',
        'This account cannot reset its password. Contact support.',
        403,
      );
    }

    const passwordHash = await argon2.hash(newPassword, { type: argon2.argon2id });
    await updateUserPassword(db, phone, passwordHash);

    await redis.del(
      resetKey,
      `forgot-otp-cooldown:${normalizedMobile}`,
      `login-attempts:${normalizedMobile}`,
      `login-lockout:${normalizedMobile}`,
    );

    return NextResponse.json({ ok: true });
  } catch {
    return errorResponse('INTERNAL_ERROR', 'Something went wrong.', 500);
  }
}
