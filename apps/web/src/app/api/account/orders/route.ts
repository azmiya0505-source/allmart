import { NextResponse } from 'next/server';
import { accountErrorJson } from '../../../../lib/auth/request-security';
import { getSessionContext } from '../../../../lib/auth/session';
import { logServerError } from '../../../../lib/logger';
import { getDealsForUser } from '../../../../lib/orders';
import type { DealStatusFilter, DealTab } from '../../../../lib/orders';

const VALID_TABS = new Set<DealTab>(['buying', 'selling']);
const VALID_STATUSES = new Set<DealStatusFilter>([
  'all',
  'pending',
  'accepted',
  'completed',
  'closed',
]);

/**
 * GET /api/account/orders
 * Lists peer-to-peer deals for the authenticated user filtered by tab and status.
 */
export async function GET(request: Request): Promise<Response> {
  try {
    const session = await getSessionContext();
    if (!session) {
      return accountErrorJson('UNAUTHENTICATED', 'Please log in to continue.', 401);
    }

    const url = new URL(request.url);
    const rawTab = url.searchParams.get('tab');
    const rawStatus = url.searchParams.get('status');

    const tab: DealTab = rawTab && VALID_TABS.has(rawTab as DealTab) ? (rawTab as DealTab) : 'buying';
    const status: DealStatusFilter =
      rawStatus && VALID_STATUSES.has(rawStatus as DealStatusFilter)
        ? (rawStatus as DealStatusFilter)
        : 'all';

    const firstName = session.displayName.trim().split(/\s+/)[0] || 'You';
    const result = await getDealsForUser(session.userId, firstName, tab, status);

    return NextResponse.json({
      ok: true,
      items: result.items,
      counts: result.counts,
    });
  } catch (error) {
    logServerError('GET /api/account/orders', error);
    return accountErrorJson('INTERNAL_ERROR', 'Something went wrong.', 500);
  }
}
