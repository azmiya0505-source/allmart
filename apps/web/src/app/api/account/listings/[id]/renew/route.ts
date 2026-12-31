import { NextResponse } from 'next/server';
import {
  accountErrorJson,
  enforceAccountRateLimit,
  verifySameOrigin,
} from '../../../../../../lib/auth/request-security';
import { getSessionContext } from '../../../../../../lib/auth/session';
import { isValidListingId, renewListing } from '../../../../../../lib/listings/listing-store';
import { logServerError } from '../../../../../../lib/logger';

/**
 * POST /api/account/listings/[id]/renew
 * Renews an expired listing owned by the authenticated user to pending_review.
 */
export async function POST(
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

    const rateLimited = await enforceAccountRateLimit(request, session.userId, 'listing-renew');
    if (rateLimited) return rateLimited;

    const { id } = await context.params;
    if (!isValidListingId(id)) {
      return accountErrorJson('VALIDATION_FAILED', 'Invalid listing ID.', 400);
    }

    const result = await renewListing(session.userId, id.trim());
    if (!result.ok) {
      const status = result.code === 'NOT_FOUND' ? 404 : 409;
      return accountErrorJson(result.code, result.message, status);
    }

    return NextResponse.json({ ok: true, listing: result.listing });
  } catch (error) {
    logServerError('POST /api/account/listings/[id]/renew', error);
    return accountErrorJson('INTERNAL_ERROR', 'Something went wrong.', 500);
  }
}
