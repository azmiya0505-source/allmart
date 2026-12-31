import { NextResponse } from 'next/server';
import {
  accountErrorJson,
  enforceAccountRateLimit,
  verifySameOrigin,
} from '../../../../../lib/auth/request-security';
import {
  bumpUserTokenVersion,
  clearSessionCookie,
  getSessionContext,
  revokeSession,
} from '../../../../../lib/auth/session';
import { logServerError } from '../../../../../lib/logger';

/**
 * POST /api/account/sessions/revoke-all
 * Invalidates all active sessions for the current user and clears the current session cookie.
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

    const rateLimited = await enforceAccountRateLimit(request, session.userId, 'revoke-all', 10);
    if (rateLimited) return rateLimited;

    await bumpUserTokenVersion(session.userId);
    await revokeSession(session.token);

    const response = NextResponse.json({ ok: true });
    clearSessionCookie(response);
    return response;
  } catch (error) {
    logServerError('POST /api/account/sessions/revoke-all', error);
    return accountErrorJson('INTERNAL_ERROR', 'Something went wrong.', 500);
  }
}
