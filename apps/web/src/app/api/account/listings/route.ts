import { NextResponse } from 'next/server';
import { accountErrorJson } from '../../../../lib/auth/request-security';
import { getSessionContext } from '../../../../lib/auth/session';
import { getAccountListings } from '../../../../lib/listings/listing-store';
import { logServerError } from '../../../../lib/logger';
import { validateMyListingsQuery } from '../../../../lib/validators/listing';

/**
 * GET /api/account/listings
 * Lists listings owned by the authenticated user with tab counts, search, sort, and pagination.
 */
export async function GET(request: Request): Promise<Response> {
  try {
    const session = await getSessionContext();
    if (!session) {
      return accountErrorJson('UNAUTHENTICATED', 'Please log in to continue.', 401);
    }

    const url = new URL(request.url);
    const query = validateMyListingsQuery({
      tab: url.searchParams.get('tab'),
      q: url.searchParams.get('q'),
      sort: url.searchParams.get('sort'),
      page: url.searchParams.get('page'),
    });

    const result = await getAccountListings(session.userId, query);
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    logServerError('GET /api/account/listings', error);
    return accountErrorJson('INTERNAL_ERROR', 'Something went wrong.', 500);
  }
}
