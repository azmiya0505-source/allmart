import { NextResponse } from 'next/server';
import {
  accountErrorJson,
  enforceAccountRateLimit,
  verifySameOrigin,
} from '../../../../lib/auth/request-security';
import { getSessionContext, updateActiveSessionFields } from '../../../../lib/auth/session';
import { updateAccountProfile } from '../../../../lib/auth/user-store';
import { logServerError } from '../../../../lib/logger';
import { validateProfileForm } from '../../../../lib/validators/account';

/**
 * PATCH /api/account/profile
 * Updates whitelisted personal details (`fullName`, `mobile`, `email`, `city`, `pinCode`).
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

    const rateLimited = await enforceAccountRateLimit(request, session.userId, 'profile');
    if (rateLimited) return rateLimited;

    const body = (await request.json()) as Record<string, unknown>;
    const validation = validateProfileForm({
      fullName: typeof body.fullName === 'string' ? body.fullName : '',
      mobile: typeof body.mobile === 'string' ? body.mobile : '',
      email: typeof body.email === 'string' ? body.email : '',
      city: typeof body.city === 'string' ? body.city : '',
      pinCode: typeof body.pinCode === 'string' ? body.pinCode : '',
    });

    if (!validation.isValid) {
      return accountErrorJson(
        'VALIDATION_FAILED',
        'Please fix the highlighted fields.',
        400,
        validation.fieldErrors,
      );
    }

    const result = await updateAccountProfile(session, validation.sanitized);
    if (!result.ok) {
      const status = result.code === 'ALREADY_EXISTS' ? 409 : 404;
      return accountErrorJson(
        result.code,
        result.message,
        status,
        result.field ? { [result.field]: result.code === 'ALREADY_EXISTS' ? `${result.field}AlreadyRegistered` : result.code } : undefined,
      );
    }

    await updateActiveSessionFields(session.token, {
      displayName: result.profile.fullName,
      ...(result.profile.mobile ? { phone: `+91${result.profile.mobile}` } : {}),
      ...(result.profile.email ? { email: result.profile.email } : {}),
    });

    return NextResponse.json({ ok: true, profile: result.profile });
  } catch (error) {
    logServerError('PATCH /api/account/profile', error);
    return accountErrorJson('INTERNAL_ERROR', 'Something went wrong.', 500);
  }
}
