import { NextResponse } from 'next/server';
import {
  accountErrorJson,
  enforceAccountRateLimit,
  verifySameOrigin,
} from '../../../../../../lib/auth/request-security';
import { getSessionContext } from '../../../../../../lib/auth/session';
import { logServerError } from '../../../../../../lib/logger';
import { setConversationBlocked } from '../../../../../../lib/messages';

/**
 * POST /api/messages/conversations/[id]/block
 * Blocks or unblocks the other participant in a conversation.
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
      'messages-block',
      20,
      60,
    );
    if (rateLimited) return rateLimited;

    const { id } = await context.params;
    let blocked = true;
    try {
      const body = (await request.json()) as { blocked?: unknown };
      if (typeof body.blocked === 'boolean') {
        blocked = body.blocked;
      }
    } catch {
      // Default to blocking if body is omitted.
    }

    const result = await setConversationBlocked(session.userId, id, blocked);
    if (!result.ok) {
      return accountErrorJson(result.code, result.message, 404);
    }

    return NextResponse.json({ ok: true, conversation: result.conversation });
  } catch (error) {
    logServerError('POST /api/messages/conversations/[id]/block', error);
    return accountErrorJson('INTERNAL_ERROR', 'Something went wrong.', 500);
  }
}
