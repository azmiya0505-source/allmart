import { NextResponse } from 'next/server';
import {
  accountErrorJson,
  enforceAccountRateLimit,
  verifySameOrigin,
} from '../../../../lib/auth/request-security';
import { getSessionContext, updateActiveSessionFields } from '../../../../lib/auth/session';
import { updateAccountAvatar } from '../../../../lib/auth/user-store';
import { logServerError } from '../../../../lib/logger';

const MAX_AVATAR_DATA_URL_LENGTH = 512 * 1024;

/**
 * POST /api/account/avatar
 * Saves a mock avatar preview URL (data:image/webp or data:image/jpeg).
 * TODO: Replace with Cloudinary signed upload verification (`uploads/<userId>/`).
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

    const rateLimited = await enforceAccountRateLimit(request, session.userId, 'avatar');
    if (rateLimited) return rateLimited;

    const body = (await request.json()) as Record<string, unknown>;
    const avatarUrl = typeof body.avatarUrl === 'string' ? body.avatarUrl.trim() : '';

    if (
      avatarUrl === '' ||
      avatarUrl.length > MAX_AVATAR_DATA_URL_LENGTH ||
      (!avatarUrl.startsWith('data:image/webp;base64,') &&
        !avatarUrl.startsWith('data:image/jpeg;base64,') &&
        !avatarUrl.startsWith('data:image/png;base64,'))
    ) {
      return accountErrorJson('VALIDATION_FAILED', 'Invalid avatar image data.', 400);
    }

    const result = await updateAccountAvatar(session, avatarUrl);
    if (!result.ok) {
      return accountErrorJson(result.code, result.message, 404);
    }

    await updateActiveSessionFields(session.token, { avatarUrl });
    return NextResponse.json({ ok: true, profile: result.profile });
  } catch (error) {
    logServerError('POST /api/account/avatar', error);
    return accountErrorJson('INTERNAL_ERROR', 'Something went wrong.', 500);
  }
}

/**
 * DELETE /api/account/avatar
 * Removes the user's profile photo.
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

    const rateLimited = await enforceAccountRateLimit(request, session.userId, 'avatar');
    if (rateLimited) return rateLimited;

    const result = await updateAccountAvatar(session, null);
    if (!result.ok) {
      return accountErrorJson(result.code, result.message, 404);
    }

    await updateActiveSessionFields(session.token, { avatarUrl: null });
    return NextResponse.json({ ok: true, profile: result.profile });
  } catch (error) {
    logServerError('DELETE /api/account/avatar', error);
    return accountErrorJson('INTERNAL_ERROR', 'Something went wrong.', 500);
  }
}
