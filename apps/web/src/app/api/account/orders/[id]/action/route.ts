import { NextResponse } from 'next/server';
import {
  accountErrorJson,
  enforceAccountRateLimit,
  verifySameOrigin,
} from '../../../../../../lib/auth/request-security';
import { getSessionContext } from '../../../../../../lib/auth/session';
import { logServerError } from '../../../../../../lib/logger';
import { MAX_COUNTER_RUPEES, performDealAction } from '../../../../../../lib/orders';
import type { DealAction } from '../../../../../../lib/orders';

const VALID_ACTIONS = new Set<DealAction>([
  'withdraw',
  'accept',
  'decline',
  'counter',
  'cancel',
  'complete',
]);

const DEAL_ID_PATTERN = /^[a-zA-Z0-9_-]{3,80}$/;

/**
 * POST /api/account/orders/[id]/action
 * Performs a role-gated state transition on a deal for the authenticated participant.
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

    const rateLimited = await enforceAccountRateLimit(request, session.userId, 'order-action', 30, 60);
    if (rateLimited) return rateLimited;

    const { id } = await context.params;
    const dealId = id.trim();
    if (!DEAL_ID_PATTERN.test(dealId)) {
      return accountErrorJson('VALIDATION_FAILED', 'Invalid order ID.', 400);
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return accountErrorJson('VALIDATION_FAILED', 'Invalid request body.', 400);
    }

    if (!body || typeof body !== 'object') {
      return accountErrorJson('VALIDATION_FAILED', 'Invalid request body.', 400);
    }

    const payload = body as { action?: unknown; counterAmountRupees?: unknown };
    if (typeof payload.action !== 'string' || !VALID_ACTIONS.has(payload.action as DealAction)) {
      return accountErrorJson('VALIDATION_FAILED', 'Invalid deal action.', 400);
    }

    const action = payload.action as DealAction;
    let counterAmountRupees: number | undefined;

    if (action === 'counter') {
      const amount =
        typeof payload.counterAmountRupees === 'number'
          ? payload.counterAmountRupees
          : Number(payload.counterAmountRupees);
      if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_COUNTER_RUPEES) {
        return accountErrorJson(
          'INVALID_COUNTER_AMOUNT',
          'Enter a valid counter offer amount in rupees.',
          400,
        );
      }
      counterAmountRupees = Math.round(amount);
    }

    const firstName = session.displayName.trim().split(/\s+/)[0] || 'You';
    const result = await performDealAction(
      session.userId,
      firstName,
      dealId,
      action,
      counterAmountRupees,
    );

    if (!result.ok) {
      const status =
        result.code === 'NOT_FOUND'
          ? 404
          : result.code === 'FORBIDDEN_ROLE'
            ? 403
            : result.code === 'INVALID_COUNTER_AMOUNT'
              ? 400
              : 409;
      return accountErrorJson(result.code, result.message, status);
    }

    return NextResponse.json({ ok: true, deal: result.deal });
  } catch (error) {
    logServerError('POST /api/account/orders/[id]/action', error);
    return accountErrorJson('INTERNAL_ERROR', 'Something went wrong.', 500);
  }
}
