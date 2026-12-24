import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  clearSessionCookie,
  revokeSession,
  SESSION_COOKIE_NAME,
} from '../../../../lib/auth/session';
import { logServerError } from '../../../../lib/logger';

/**
 * POST /api/auth/logout
 * Invalidates the active session in Redis and clears the httpOnly session cookie.
 */
export async function POST(): Promise<Response> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (token) {
      await revokeSession(token);
    }

    const response = NextResponse.json({ ok: true });
    clearSessionCookie(response);
    return response;
  } catch (error) {
    logServerError('/api/auth/logout', error);
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'Could not log out. Please try again.' } },
      { status: 500 },
    );
  }
}
