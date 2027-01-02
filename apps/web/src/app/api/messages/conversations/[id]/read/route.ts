import { NextResponse } from 'next/server';
import {
  accountErrorJson,
  verifySameOrigin,
} from '../../../../../../lib/auth/request-security';
import { getSessionContext } from '../../../../../../lib/auth/session';
import { logServerError } from '../../../../../../lib/logger';
import { getTotalUnreadMessages, markConversationRead } from '../../../../../../lib/messages';

/**
 * POST /api/messages/conversations/[id]/read
 * Marks a conversation as read for the authenticated participant.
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

    const { id } = await context.params;
    const result = await markConversationRead(session.userId, id);
    if (!result.ok) {
      return accountErrorJson(result.code, result.message, 404);
    }

    const firstName = session.displayName.trim().split(/\s+/)[0] || 'You';
    const totalUnreadCount = await getTotalUnreadMessages(session.userId, firstName);

    return NextResponse.json({
      ok: true,
      conversation: result.conversation,
      totalUnreadCount,
    });
  } catch (error) {
    logServerError('POST /api/messages/conversations/[id]/read', error);
    return accountErrorJson('INTERNAL_ERROR', 'Something went wrong.', 500);
  }
}
