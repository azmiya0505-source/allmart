import { NextResponse } from 'next/server';
import {
  accountErrorJson,
  enforceAccountRateLimit,
  verifySameOrigin,
} from '../../../../../../lib/auth/request-security';
import { getSessionContext } from '../../../../../../lib/auth/session';
import { logServerError } from '../../../../../../lib/logger';
import { getConversationMessages, sendMessage } from '../../../../../../lib/messages';

/**
 * GET /api/messages/conversations/[id]/messages
 * Returns paginated messages for a conversation the session user participates in.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  try {
    const session = await getSessionContext();
    if (!session) {
      return accountErrorJson('UNAUTHENTICATED', 'Please log in to continue.', 401);
    }

    const { id } = await context.params;
    const url = new URL(request.url);
    const cursor = url.searchParams.get('cursor');
    const rawLimit = Number(url.searchParams.get('limit') ?? '30');
    const limit = Number.isFinite(rawLimit) ? rawLimit : 30;

    const result = await getConversationMessages(session.userId, id, cursor, limit);
    if (!result) {
      return accountErrorJson('NOT_FOUND', 'Conversation not found.', 404);
    }

    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    logServerError('GET /api/messages/conversations/[id]/messages', error);
    return accountErrorJson('INTERNAL_ERROR', 'Something went wrong.', 500);
  }
}

/**
 * POST /api/messages/conversations/[id]/messages
 * Sends a plain-text message as the authenticated user. Enforces block and rate limits.
 * Never logs message contents.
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

    const rateLimited = await enforceAccountRateLimit(
      request,
      session.userId,
      'messages-send',
      30,
      60,
    );
    if (rateLimited) return rateLimited;

    const { id } = await context.params;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return accountErrorJson('VALIDATION_FAILED', 'Invalid request body.', 400);
    }

    const text =
      body && typeof body === 'object' && 'text' in body
        ? (body as { text?: unknown }).text
        : undefined;

    if (typeof text !== 'string') {
      return accountErrorJson('VALIDATION_FAILED', 'Message text is required.', 400);
    }

    const result = await sendMessage(session.userId, id, text);
    if (!result.ok) {
      const status =
        result.code === 'NOT_FOUND' ? 404 : result.code === 'BLOCKED' ? 403 : 400;
      return accountErrorJson(result.code, result.message, status);
    }

    return NextResponse.json({
      ok: true,
      message: result.message,
      conversation: result.conversation,
    });
  } catch (error) {
    logServerError('POST /api/messages/conversations/[id]/messages', error);
    return accountErrorJson('INTERNAL_ERROR', 'Something went wrong.', 500);
  }
}
