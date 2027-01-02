import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGetSessionContext = vi.fn();
const mockVerifySameOrigin = vi.fn();
const mockEnforceAccountRateLimit = vi.fn();

vi.mock('../../../lib/auth/session', () => ({
  getSessionContext: () => mockGetSessionContext(),
}));

vi.mock('../../../lib/auth/request-security', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../lib/auth/request-security')>();
  return {
    ...actual,
    verifySameOrigin: (req: Request) => mockVerifySameOrigin(req),
    enforceAccountRateLimit: (...args: unknown[]) => mockEnforceAccountRateLimit(...args),
  };
});

import {
  getOrCreateConversation,
  resetMessagesForTests,
  setConversationBlocked,
} from '../../../lib/messages';
import { POST as postBlock } from './conversations/[id]/block/route';
import {
  GET as getMessages,
  POST as postMessage,
} from './conversations/[id]/messages/route';
import { GET as getConversations } from './conversations/route';

describe('API /api/messages', () => {
  beforeEach(() => {
    resetMessagesForTests();
    vi.clearAllMocks();
    mockVerifySameOrigin.mockReturnValue(true);
    mockEnforceAccountRateLimit.mockResolvedValue(null);
  });

  it('returns 401 when logged out', async () => {
    mockGetSessionContext.mockResolvedValue(null);
    const res = await getConversations();
    expect(res.status).toBe(401);
  });

  it('returns 404 when a non-participant reads or posts to a conversation', async () => {
    const opened = await getOrCreateConversation('buyer-1', 'Azmi', 'lst-1003');
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;

    mockGetSessionContext.mockResolvedValue({ userId: 'outsider-9', displayName: 'Stranger' });

    const getRes = await getMessages(
      new Request(`http://localhost:3000/api/messages/conversations/${opened.conversation.id}/messages`),
      { params: Promise.resolve({ id: opened.conversation.id }) },
    );
    expect(getRes.status).toBe(404);

    const postRes = await postMessage(
      new Request(`http://localhost:3000/api/messages/conversations/${opened.conversation.id}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: 'Hello' }),
      }),
      { params: Promise.resolve({ id: opened.conversation.id }) },
    );
    expect(postRes.status).toBe(404);
  });

  it('returns 403 when sending to a blocked conversation', async () => {
    const opened = await getOrCreateConversation('buyer-1', 'Azmi', 'lst-1003');
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;

    await setConversationBlocked('buyer-1', opened.conversation.id, true);
    mockGetSessionContext.mockResolvedValue({ userId: 'buyer-1', displayName: 'Azmi' });

    const res = await postMessage(
      new Request(`http://localhost:3000/api/messages/conversations/${opened.conversation.id}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: 'Still there?' }),
      }),
      { params: Promise.resolve({ id: opened.conversation.id }) },
    );
    expect(res.status).toBe(403);
  });

  it('returns 403 on invalid Origin and 429 when rate limited', async () => {
    const opened = await getOrCreateConversation('buyer-1', 'Azmi', 'lst-1003');
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;

    mockGetSessionContext.mockResolvedValue({ userId: 'buyer-1', displayName: 'Azmi' });
    mockVerifySameOrigin.mockReturnValue(false);

    const csrfRes = await postBlock(
      new Request(`http://localhost:3000/api/messages/conversations/${opened.conversation.id}/block`, {
        method: 'POST',
      }),
      { params: Promise.resolve({ id: opened.conversation.id }) },
    );
    expect(csrfRes.status).toBe(403);

    mockVerifySameOrigin.mockReturnValue(true);
    mockEnforceAccountRateLimit.mockResolvedValue(
      new Response(JSON.stringify({ ok: false, code: 'RATE_LIMITED', message: 'Too many requests.' }), {
        status: 429,
        headers: { 'Retry-After': '60' },
      }),
    );

    const rlRes = await postMessage(
      new Request(`http://localhost:3000/api/messages/conversations/${opened.conversation.id}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: 'Spam' }),
      }),
      { params: Promise.resolve({ id: opened.conversation.id }) },
    );
    expect(rlRes.status).toBe(429);
  });
});
