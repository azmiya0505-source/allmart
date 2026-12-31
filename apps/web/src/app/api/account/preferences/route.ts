import { NextResponse } from 'next/server';
import { LOCALE_COOKIE_MAX_AGE_SECONDS, LOCALE_COOKIE_NAME } from '../../../../i18n/config';
import {
  accountErrorJson,
  enforceAccountRateLimit,
  verifySameOrigin,
} from '../../../../lib/auth/request-security';
import { getSessionContext } from '../../../../lib/auth/session';
import { updateAccountPreferences } from '../../../../lib/auth/user-store';
import { logServerError } from '../../../../lib/logger';
import { validatePreferencesInput } from '../../../../lib/validators/account';

/**
 * PATCH /api/account/preferences
 * Saves language, buyer phone-visibility toggle, and notification preferences (mock).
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

    const rateLimited = await enforceAccountRateLimit(request, session.userId, 'preferences');
    if (rateLimited) return rateLimited;

    const body = (await request.json()) as Record<string, unknown>;
    const validation = validatePreferencesInput({
      locale: body.locale as never,
      showPhoneToBuyers: Boolean(body.showPhoneToBuyers),
      notifyMessages: Boolean(body.notifyMessages),
      notifyOffers: Boolean(body.notifyOffers),
      notifyTips: Boolean(body.notifyTips),
    });

    if (!validation.isValid || !validation.sanitized) {
      return accountErrorJson('VALIDATION_FAILED', 'Invalid preference values.', 400);
    }

    const result = await updateAccountPreferences(session, validation.sanitized);
    if (!result.ok) {
      return accountErrorJson(result.code, result.message, 404);
    }

    const response = NextResponse.json({ ok: true, profile: result.profile });
    response.cookies.set(LOCALE_COOKIE_NAME, validation.sanitized.locale, {
      path: '/',
      maxAge: LOCALE_COOKIE_MAX_AGE_SECONDS,
      sameSite: 'lax',
    });
    return response;
  } catch (error) {
    logServerError('PATCH /api/account/preferences', error);
    return accountErrorJson('INTERNAL_ERROR', 'Something went wrong.', 500);
  }
}
