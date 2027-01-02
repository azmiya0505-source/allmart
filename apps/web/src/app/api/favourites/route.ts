import { NextResponse } from 'next/server';
import { accountErrorJson } from '../../../lib/auth/request-security';
import { getSessionContext } from '../../../lib/auth/session';
import { listFavourites } from '../../../lib/favourites';
import { logServerError } from '../../../lib/logger';

/**
 * GET /api/favourites
 * Lists all saved listings for the authenticated user.
 */
export async function GET(): Promise<Response> {
  try {
    const session = await getSessionContext();
    if (!session) {
      return accountErrorJson('UNAUTHENTICATED', 'Please log in to continue.', 401);
    }

    const result = await listFavourites(session.userId);
    return NextResponse.json({
      ok: true,
      items: result.items,
      ids: result.ids,
      count: result.count,
    });
  } catch (error) {
    logServerError('GET /api/favourites', error);
    return accountErrorJson('INTERNAL_ERROR', 'Something went wrong.', 500);
  }
}
