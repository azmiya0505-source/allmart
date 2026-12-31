import { NextResponse } from 'next/server';
import {
  accountErrorJson,
  enforceAccountRateLimit,
  verifySameOrigin,
} from '../../../../../lib/auth/request-security';
import { getSessionContext } from '../../../../../lib/auth/session';
import { isValidListingId, softDeleteListing } from '../../../../../lib/listings/listing-store';
import { logServerError } from '../../../../../lib/logger';

/**
 * DELETE /api/account/listings/[id]
 * Soft-deletes (archives) a listing owned by the authenticated user.
 */
export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  try {
    if (!verifySameOrigin(request)) {
      return accountErrorJson('CSRF_INVALID', 'Invalid request origin.', 403);
    }

    const session = await getSessionContext();
    if (!session) {
      return accountErrorJson('UNAUTHENTICATED', 'Please log in to continue.', 401);
    }

    const rateLimited = await enforceAccountRateLimit(request, session.userId, 'listing-delete');
    if (rateLimited) return rateLimited;

    const { id } = await context.params;
    if (!isValidListingId(id)) {
      return accountErrorJson('VALIDATION_FAILED', 'Invalid listing ID.', 400);
    }

    const result = await softDeleteListing(session.userId, id.trim());
    if (!result.ok) {
      const status = result.code === 'NOT_FOUND' ? 404 : 409;
      return accountErrorJson(result.code, result.message, status);
    }

    return NextResponse.json({ ok: true, listing: result.listing });
  } catch (error) {
    logServerError('DELETE /api/account/listings/[id]', error);
    return accountErrorJson('INTERNAL_ERROR', 'Something went wrong.', 500);
  }
}
