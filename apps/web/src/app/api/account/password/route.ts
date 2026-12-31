import { NextResponse } from 'next/server';
import {
  accountErrorJson,
  enforceAccountRateLimit,
  verifySameOrigin,
} from '../../../../lib/auth/request-security';
import {
  bumpUserTokenVersion,
  getSessionContext,
} from '../../../../lib/auth/session';
import {
  getOrHydrateAccountUser,
  updateAccountPassword,
} from '../../../../lib/auth/user-store';
import { logServerError } from '../../../../lib/logger';
import { checkRateLimit, rateLimitKey } from '../../../../lib/auth/rate-limit';
import { getRedis } from '../../../../lib/redis';
import { validateChangePasswordForm } from '../../../../lib/validators/account';

const PASSWORD_FAIL_LIMIT = 5;
const PASSWORD_FAIL_WINDOW_SECONDS = 15 * 60;

/**
 * POST /api/account/password
 * Verifies current password (when set), hashes the new password with argon2id,
 * and invalidates all OTHER sessions of this user while keeping the current session active.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    if (!verifySameOrigin(request)) {
      return accountErrorJson('CSRF_INVALID', 'Invalid request origin.', 403);
    }

    const session = await getSessionContext();
    if (!session) {
      return accountErrorJson('UNAUTHENTICATED', 'Please log in to continue.', 401);
    }

    const rateLimited = await enforceAccountRateLimit(request, session.userId, 'password');
    if (rateLimited) return rateLimited;

    const record = await getOrHydrateAccountUser(session);
    const body = (await request.json()) as Record<string, unknown>;
    const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
    const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : '';

    const validation = validateChangePasswordForm({
      hasPassword: record.hasPassword,
      currentPassword,
      newPassword,
      confirmPassword,
      ...(record.email ? { email: record.email } : {}),
      ...(record.mobile ? { mobile: record.mobile } : {}),
    });

    if (!validation.isValid) {
      return accountErrorJson(
        'VALIDATION_FAILED',
        'Please fix the highlighted fields.',
        400,
        validation.fieldErrors,
      );
    }

    const result = await updateAccountPassword(session, {
      currentPassword,
      newPassword,
    });

    if (!result.ok) {
      if (result.code === 'INVALID_CREDENTIALS') {
        const redis = getRedis();
        const failCheck = await checkRateLimit(
          redis,
          rateLimitKey('acct-pwd-fail', `user:${session.userId}`),
          PASSWORD_FAIL_LIMIT,
          PASSWORD_FAIL_WINDOW_SECONDS,
        );
        if (!failCheck.allowed) {
          return accountErrorJson(
            'RATE_LIMITED',
            'Too many failed password attempts. Try again later.',
            429,
            undefined,
            { 'Retry-After': String(failCheck.retryAfter ?? PASSWORD_FAIL_WINDOW_SECONDS) },
          );
        }
        return accountErrorJson('INVALID_CREDENTIALS', result.message, 401, {
          currentPassword: 'currentPasswordIncorrect',
        });
      }
      return accountErrorJson(result.code, result.message, 404);
    }

    // Clear failed password counter and invalidate all OTHER sessions (keep current session)
    const redis = getRedis();
    await redis.del(rateLimitKey('acct-pwd-fail', `user:${session.userId}`));
    await bumpUserTokenVersion(session.userId, session.token);

    return NextResponse.json({ ok: true, profile: result.profile });
  } catch (error) {
    logServerError('POST /api/account/password', error);
    return accountErrorJson('INTERNAL_ERROR', 'Something went wrong.', 500);
  }
}
