import { NextResponse } from 'next/server';
import {
  accountErrorJson,
  enforceAccountRateLimit,
  verifySameOrigin,
} from '../../../../lib/auth/request-security';
import { getSessionContext } from '../../../../lib/auth/session';
import { addFavourite, removeFavourite } from '../../../../lib/favourites';
import { logServerError } from '../../../../lib/logger';

/**
 * POST /api/favourites/[listingId]
 * Adds a listing to the authenticated user's favourites (idempotent).
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ listingId: string }> },
): Promise<Response> {
  try {
    if (!verifySameOrigin(request)) {
      return accountErrorJson('CSRF_INVALID', 'Invalid request origin.', 403);
    }

    const session = await getSessionContext();
    if (!session) {
      return accountErrorJson('UNAUTHENTICATED', 'Please log in to continue.', 401);
    }

    const rateLimited = await enforceAccountRateLimit(request, session.userId, 'favourite-write', 60, 60);
    if (rateLimited) return rateLimited;

    const { listingId } = await context.params;
    const result = await addFavourite(session.userId, listingId);

    if (!result.ok) {
      const status = result.code === 'NOT_FOUND' ? 404 : 400;
      return accountErrorJson(result.code, result.message, status);
    }

    return NextResponse.json({
      ok: true,
      listingId: result.listingId,
      isFavourited: result.isFavourited,
      count: result.count,
    });
  } catch (error) {
    logServerError('POST /api/favourites/[listingId]', error);
    return accountErrorJson('INTERNAL_ERROR', 'Something went wrong.', 500);
  }
}

/**
 * DELETE /api/favourites/[listingId]
 * Removes a listing from the authenticated user's favourites (idempotent).
 */
export async function DELETE(
  request: Request,
  context: { params: Promise<{ listingId: string }> },
): Promise<Response> {
  try {
    if (!verifySameOrigin(request)) {
      return accountErrorJson('CSRF_INVALID', 'Invalid request origin.', 403);
    }

    const session = await getSessionContext();
    if (!session) {
      return accountErrorJson('UNAUTHENTICATED', 'Please log in to continue.', 401);
    }

    const rateLimited = await enforceAccountRateLimit(request, session.userId, 'favourite-write', 60, 60);
    if (rateLimited) return rateLimited;

    const { listingId } = await context.params;
    const result = await removeFavourite(session.userId, listingId);

    if (!result.ok) {
      return accountErrorJson(result.code, result.message, 400);
    }

    return NextResponse.json({
      ok: true,
      listingId: result.listingId,
      isFavourited: result.isFavourited,
      count: result.count,
    });
  } catch (error) {
    logServerError('DELETE /api/favourites/[listingId]', error);
    return accountErrorJson('INTERNAL_ERROR', 'Something went wrong.', 500);
  }
}
