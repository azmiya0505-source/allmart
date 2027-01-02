import { NextResponse } from 'next/server';
import {
  accountErrorJson,
  enforceAccountRateLimit,
  verifySameOrigin,
} from '../../../../../../lib/auth/request-security';
import { getSessionContext } from '../../../../../../lib/auth/session';
import { logServerError } from '../../../../../../lib/logger';
import { reportConversation, type MessageReportReason } from '../../../../../../lib/messages';

const VALID_REASONS = new Set<MessageReportReason>([
  'spam',
  'scam_fraud',
  'harassment',
  'inappropriate',
  'other',
]);

/**
 * POST /api/messages/conversations/[id]/report
 * Files a moderation report for a conversation. Never logs message contents.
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
      'messages-report',
      10,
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

    const payload = body as { reason?: unknown; note?: unknown };
    if (typeof payload.reason !== 'string' || !VALID_REASONS.has(payload.reason as MessageReportReason)) {
      return accountErrorJson('VALIDATION_FAILED', 'Select a valid report reason.', 400);
    }

    const note = typeof payload.note === 'string' ? payload.note : undefined;
    const result = await reportConversation(
      session.userId,
      id,
      payload.reason as MessageReportReason,
      note,
    );

    if (!result.ok) {
      return accountErrorJson(result.code, result.message, 404);
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    logServerError('POST /api/messages/conversations/[id]/report', error);
    return accountErrorJson('INTERNAL_ERROR', 'Something went wrong.', 500);
  }
}
