import { beforeEach, describe, expect, it } from 'vitest';
import {
  getConversationMessages,
  getOrCreateConversation,
  hasSafetyRiskKeyword,
  markConversationRead,
  resetMessagesForTests,
  sendMessage,
  setConversationBlocked,
} from './index';

describe('lib/messages/message-store', () => {
  beforeEach(() => {
    resetMessagesForTests();
  });

  it('never creates duplicate conversations for the same listing, buyer, and seller', async () => {
    const first = await getOrCreateConversation('buyer-dup-1', 'Azmi', 'lst-1003');
    const second = await getOrCreateConversation('buyer-dup-1', 'Azmi', 'lst-1003');
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    if (first.ok && second.ok) {
      expect(second.conversation.id).toBe(first.conversation.id);
      expect(second.isNew).toBe(false);
    }
  });

  it('enforces participant-only access for reading and sending', async () => {
    const opened = await getOrCreateConversation('buyer-a', 'Azmi', 'lst-1003');
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;

    const sent = await sendMessage('buyer-a', opened.conversation.id, 'Hello, still available?');
    expect(sent.ok).toBe(true);

    const outsiderRead = await getConversationMessages('stranger-z', opened.conversation.id);
    expect(outsiderRead).toBeNull();

    const outsiderSend = await sendMessage('stranger-z', opened.conversation.id, 'Sneaking in');
    expect(outsiderSend.ok).toBe(false);
    if (!outsiderSend.ok) {
      expect(outsiderSend.code).toBe('NOT_FOUND');
    }
  });

  it('blocks sending when either participant blocks the conversation', async () => {
    const opened = await getOrCreateConversation('buyer-b', 'Azmi', 'lst-1003');
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;

    const blocked = await setConversationBlocked('buyer-b', opened.conversation.id, true);
    expect(blocked.ok).toBe(true);

    const sendAttempt = await sendMessage('buyer-b', opened.conversation.id, 'Ping');
    expect(sendAttempt.ok).toBe(false);
    if (!sendAttempt.ok) {
      expect(sendAttempt.code).toBe('BLOCKED');
    }
  });

  it('paginates messages and clears unread count on mark read', async () => {
    const opened = await getOrCreateConversation('buyer-c', 'Azmi', 'lst-1003');
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;

    await sendMessage('buyer-c', opened.conversation.id, 'One');
    await sendMessage('buyer-c', opened.conversation.id, 'Two');
    await sendMessage('buyer-c', opened.conversation.id, 'Three');

    const page1 = await getConversationMessages('buyer-c', opened.conversation.id, null, 2);
    expect(page1?.items.map((m) => m.text)).toEqual(['Two', 'Three']);
    expect(page1?.hasMore).toBe(true);

    const page2 = await getConversationMessages(
      'buyer-c',
      opened.conversation.id,
      page1?.nextCursor,
      2,
    );
    expect(page2?.items.map((m) => m.text)).toEqual(['One']);
    expect(page2?.hasMore).toBe(false);

    const marked = await markConversationRead('buyer-c', opened.conversation.id);
    expect(marked.ok).toBe(true);
    if (marked.ok) {
      expect(marked.conversation.unreadCount).toBe(0);
    }
  });

  it('detects safety risk keywords for soft warnings', () => {
    expect(hasSafetyRiskKeyword('Please share OTP')).toBe(true);
    expect(hasSafetyRiskKeyword('Send UPI now')).toBe(true);
    expect(hasSafetyRiskKeyword('Pay advance payment to hold')).toBe(true);
    expect(hasSafetyRiskKeyword('Can we meet at the metro station?')).toBe(false);
  });
});
