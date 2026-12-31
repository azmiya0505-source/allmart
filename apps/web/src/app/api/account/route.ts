import { NextResponse } from 'next/server';
import {
  accountErrorJson,
  enforceAccountRateLimit,
  verifySameOrigin,
} from '../../../lib/auth/request-security';
import {
  bumpUserTokenVersion,
  clearSessionCookie,
  getSessionContext,
  revokeSession,
} from '../../../lib/auth/session';
import {
  disconnectGoogleAccount,
  getOrHydrateAccountUser,
  softDeleteAccount,
} from '../../../lib/auth/user-store';
import { logServerError } from '../../../lib/logger';
import { validateDeleteConfirmation } from '../../../lib/validators/account';

/**
 * DELETE /api/account
 * Soft-deletes the user's account (`status: "deleted"`, `deletedAt`), revokes all sessions,
 * and clears the session cookie.
 */
export async function DELETE(request: Request): Promise<Response> {
  try {
    if (!verifySameOrigin(request)) {
      return accountErrorJson('CSRF_INVALID', 'Invalid request origin.', 403);
    }

    const session = await getSessionContext();
    if (!session) {
      return accountErrorJson('UNAUTHENTICATED', 'Please log in to continue.', 401);
    }

    const rateLimited = await enforceAccountRateLimit(request, session.userId, 'delete', 5);
    if (rateLimited) return rateLimited;

    const record = await getOrHydrateAccountUser(session);
    const body = (await request.json()) as Record<string, unknown>;
    const confirmWord = typeof body.confirmWord === 'string' ? body.confirmWord : '';
    const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';

    const validation = validateDeleteConfirmation(
      confirmWord,
      record.hasPassword,
      currentPassword,
    );
    if (!validation.isValid) {
      return accountErrorJson(
        'VALIDATION_FAILED',
        'Please complete the confirmation fields.',
        400,
        validation.fieldErrors,
      );
    }

    const result = await softDeleteAccount(session, currentPassword);
    if (!result.ok) {
      const status = result.code === 'INVALID_CREDENTIALS' ? 401 : 404;
      return accountErrorJson(
        result.code,
        result.message,
        status,
        result.field ? { [result.field]: 'currentPasswordIncorrect' } : undefined,
      );
    }

    await bumpUserTokenVersion(session.userId);
    await revokeSession(session.token);

    const response = NextResponse.json({ ok: true });
    clearSessionCookie(response);
    return response;
  } catch (error) {
    logServerError('DELETE /api/account', error);
    return accountErrorJson('INTERNAL_ERROR', 'Something went wrong.', 500);
  }
}

/**
 * PATCH /api/account — disconnects Google if a password is set.
 */
export async function PATCH(request: Request): Promise<Response> {
  try {
    if (!verifySameOrigin(request)) {
      return accountErrorJson('CSRF_INVALID', 'Invalid request origin.', 403);
    }

    const session = await getSessionContext();
    if (!session) {
      return accountErrorJson('UNAUTHENTICATED', 'Please log in to continue.', 401);
    }

    const rateLimited = await enforceAccountRateLimit(request, session.userId, 'google-disconnect', 10);
    if (rateLimited) return rateLimited;

    const body = (await request.json()) as Record<string, unknown>;
    if (body.action !== 'disconnect_google') {
      return accountErrorJson('VALIDATION_FAILED', 'Unsupported action.', 400);
    }

    const result = await disconnectGoogleAccount(session);
    if (!result.ok) {
      const status = result.code === 'PASSWORD_REQUIRED_FOR_DISCONNECT' ? 400 : 404;
      return accountErrorJson(result.code, result.message, status);
    }

    return NextResponse.json({ ok: true, profile: result.profile });
  } catch (error) {
    logServerError('PATCH /api/account', error);
    return accountErrorJson('INTERNAL_ERROR', 'Something went wrong.', 500);
  }
}
