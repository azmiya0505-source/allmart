import { NextResponse } from 'next/server';
import {
  accountErrorJson,
  enforceAccountRateLimit,
  verifySameOrigin,
} from '../../../../lib/auth/request-security';
import { getSessionContext } from '../../../../lib/auth/session';
import { logServerError } from '../../../../lib/logger';
import { getOrCreateConversation, listConversations } from '../../../../lib/messages';

/**
 * GET /api/messages/conversations
 * Lists conversations belonging to the authenticated user.
 */
export async function GET(): Promise<Response> {
  try {
    const session = await getSessionContext();
    if (!session) {
      return accountErrorJson('UNAUTHENTICATED', 'Please log in to continue.', 401);
    }

    const firstName = session.displayName.trim().split(/\s+/)[0] || 'You';
    const result = await listConversations(session.userId, firstName);
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    logServerError('GET /api/messages/conversations', error);
    return accountErrorJson('INTERNAL_ERROR', 'Something went wrong.', 500);
  }
}

/**
 * POST /api/messages/conversations
 * Finds or creates a conversation for the given listingId and session user.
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

    const rateLimited = await enforceAccountRateLimit(
      request,
      session.userId,
      'messages-open',
      30,
      60,
    );
    if (rateLimited) return rateLimited;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return accountErrorJson('VALIDATION_FAILED', 'Invalid request body.', 400);
    }

    const listingId =
      body && typeof body === 'object' && 'listingId' in body
        ? (body as { listingId?: unknown }).listingId
        : undefined;

    if (typeof listingId !== 'string' || !listingId.trim()) {
      return accountErrorJson('VALIDATION_FAILED', 'A valid listingId is required.', 400);
    }

    const firstName = session.displayName.trim().split(/\s+/)[0] || 'You';
    const result = await getOrCreateConversation(session.userId, firstName, listingId);

    if (!result.ok) {
      const status =
        result.code === 'NOT_FOUND'
          ? 404
          : result.code === 'CANNOT_CHAT_SELF'
            ? 400
            : 400;
      return accountErrorJson(result.code, result.message, status);
    }

    return NextResponse.json({
      ok: true,
      conversation: result.conversation,
      isNew: result.isNew,
    });
  } catch (error) {
    logServerError('POST /api/messages/conversations', error);
    return accountErrorJson('INTERNAL_ERROR', 'Something went wrong.', 500);
  }
}
