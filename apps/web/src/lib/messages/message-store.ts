import { randomUUID } from 'node:crypto';
import { getListingById, isValidListingId } from '../listings/listing-store';
import { MAX_MESSAGE_LENGTH, normalizeMessageText } from './safety';
import type {
  ConversationListResult,
  ConversationMutationResult,
  ConversationSummary,
  MessageListResult,
  MessageRecord,
  MessageReportReason,
  MessageReportRecord,
  OpenConversationResult,
  SendMessageResult,
} from './types';

interface StoredConversation {
  id: string;
  listingId: string;
  listingTitle: string;
  listingPricePaise: number;
  listingImageUrl: string;
  listingImageAlt: string;
  listingStatus: ConversationSummary['listingStatus'];
  buyerId: string;
  buyerFirstName: string;
  sellerId: string;
  sellerFirstName: string;
  unreadByBuyer: number;
  unreadBySeller: number;
  blockedByBuyer: boolean;
  blockedBySeller: boolean;
  lastMessageText: string;
  lastMessageAt: string;
}

const CONVERSATION_ID_PATTERN = /^[a-zA-Z0-9_-]{3,80}$/;

const globalMessageStore = globalThis as typeof globalThis & {
  __allmartConversations?: Map<string, StoredConversation>;
  __allmartConversationMessages?: Map<string, MessageRecord[]>;
  __allmartConversationReports?: MessageReportRecord[];
  __allmartSeededChatUsers?: Set<string>;
};

function getConversationsMap(): Map<string, StoredConversation> {
  if (!globalMessageStore.__allmartConversations) {
    globalMessageStore.__allmartConversations = new Map();
  }
  return globalMessageStore.__allmartConversations;
}

function getMessagesMap(): Map<string, MessageRecord[]> {
  if (!globalMessageStore.__allmartConversationMessages) {
    globalMessageStore.__allmartConversationMessages = new Map();
  }
  return globalMessageStore.__allmartConversationMessages;
}

function getReportsList(): MessageReportRecord[] {
  if (!globalMessageStore.__allmartConversationReports) {
    globalMessageStore.__allmartConversationReports = [];
  }
  return globalMessageStore.__allmartConversationReports;
}

function getSeededUsers(): Set<string> {
  if (!globalMessageStore.__allmartSeededChatUsers) {
    globalMessageStore.__allmartSeededChatUsers = new Set();
  }
  return globalMessageStore.__allmartSeededChatUsers;
}

function makeConversationKey(listingId: string, buyerId: string, sellerId: string): string {
  return `${listingId}::${buyerId}::${sellerId}`;
}

function isParticipant(conv: StoredConversation, userId: string): boolean {
  return conv.buyerId === userId || conv.sellerId === userId;
}

function toSummary(conv: StoredConversation, viewerId: string): ConversationSummary {
  const isBuyer = conv.buyerId === viewerId;
  return {
    id: conv.id,
    listingId: conv.listingId,
    listingTitle: conv.listingTitle,
    listingPricePaise: conv.listingPricePaise,
    listingImageUrl: conv.listingImageUrl,
    listingImageAlt: conv.listingImageAlt,
    listingStatus: conv.listingStatus,
    buyerId: conv.buyerId,
    sellerId: conv.sellerId,
    otherUserId: isBuyer ? conv.sellerId : conv.buyerId,
    otherUserFirstName: isBuyer ? conv.sellerFirstName : conv.buyerFirstName,
    lastMessageText: conv.lastMessageText,
    lastMessageAt: conv.lastMessageAt,
    unreadCount: isBuyer ? conv.unreadByBuyer : conv.unreadBySeller,
    isBlockedByMe: isBuyer ? conv.blockedByBuyer : conv.blockedBySeller,
    isBlockedByOther: isBuyer ? conv.blockedBySeller : conv.blockedByBuyer,
  };
}

function findConversationByKey(
  listingId: string,
  buyerId: string,
  sellerId: string,
): StoredConversation | null {
  const targetKey = makeConversationKey(listingId, buyerId, sellerId);
  for (const conv of getConversationsMap().values()) {
    if (makeConversationKey(conv.listingId, conv.buyerId, conv.sellerId) === targetKey) {
      return conv;
    }
  }
  return null;
}

/**
 * Seeds realistic mock conversations for a newly visiting authenticated user.
 * Never exposes phone numbers or emails.
 * TODO: Remove mock seeding when connected to MongoDB `conversations` and `messages` collections.
 */
async function ensureConversationsSeeded(userId: string, userFirstName: string): Promise<void> {
  const seeded = getSeededUsers();
  if (seeded.has(userId)) return;
  seeded.add(userId);

  const convMap = getConversationsMap();
  const msgMap = getMessagesMap();
  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3600_000).toISOString();

  const listingA = await getListingById('lst-1001');
  if (listingA) {
    const id = `conv-${userId.slice(-6)}-1`;
    const otherId = listingA.seller.id === userId ? 'usr-mock-buyer-1' : listingA.seller.id;
    const otherFirst = listingA.seller.name.split(/\s+/)[0] || 'Priya';
    const lastText = 'Yes, it is still available. You can inspect it near Indiranagar metro.';
    convMap.set(id, {
      id,
      listingId: listingA.id,
      listingTitle: listingA.title,
      listingPricePaise: listingA.pricePaise,
      listingImageUrl: listingA.imageUrl,
      listingImageAlt: listingA.imageAlt,
      listingStatus: listingA.status,
      buyerId: userId,
      buyerFirstName: userFirstName,
      sellerId: otherId,
      sellerFirstName: otherFirst,
      unreadByBuyer: 1,
      unreadBySeller: 0,
      blockedByBuyer: false,
      blockedBySeller: false,
      lastMessageText: lastText,
      lastMessageAt: hoursAgo(2),
    });
    msgMap.set(id, [
      {
        id: `${id}-m1`,
        conversationId: id,
        senderId: userId,
        text: 'Hi! Is this still available?',
        createdAt: hoursAgo(26),
        deliveryStatus: 'sent',
      },
      {
        id: `${id}-m2`,
        conversationId: id,
        senderId: otherId,
        text: lastText,
        createdAt: hoursAgo(2),
        deliveryStatus: 'sent',
      },
    ]);
  }

  const listingB = await getListingById('lst-1002');
  if (listingB) {
    const id = `conv-${userId.slice(-6)}-2`;
    const otherId = listingB.seller.id === userId ? 'usr-mock-buyer-2' : listingB.seller.id;
    const otherFirst = listingB.seller.name.split(/\s+/)[0] || 'Rohan';
    const lastText = 'Sure, let us meet tomorrow at 5 PM outside the mall.';
    convMap.set(id, {
      id,
      listingId: listingB.id,
      listingTitle: listingB.title,
      listingPricePaise: listingB.pricePaise,
      listingImageUrl: listingB.imageUrl,
      listingImageAlt: listingB.imageAlt,
      listingStatus: listingB.status,
      buyerId: userId,
      buyerFirstName: userFirstName,
      sellerId: otherId,
      sellerFirstName: otherFirst,
      unreadByBuyer: 0,
      unreadBySeller: 0,
      blockedByBuyer: false,
      blockedBySeller: false,
      lastMessageText: lastText,
      lastMessageAt: hoursAgo(12),
    });
    msgMap.set(id, [
      {
        id: `${id}-m1`,
        conversationId: id,
        senderId: userId,
        text: 'Can we meet in a public place to check the scooter?',
        createdAt: hoursAgo(14),
        deliveryStatus: 'sent',
      },
      {
        id: `${id}-m2`,
        conversationId: id,
        senderId: otherId,
        text: lastText,
        createdAt: hoursAgo(12),
        deliveryStatus: 'sent',
      },
    ]);
  }
}

export function isValidConversationId(id: string): boolean {
  return Boolean(id && CONVERSATION_ID_PATTERN.test(id.trim()));
}

/**
 * Lists all conversations for `userId` ordered by most recent message first.
 * TODO: Replace with MongoDB `conversations` query indexed by `{ participants: 1, lastMessageAt: -1 }`.
 */
export async function listConversations(
  userId: string,
  userFirstName = 'You',
): Promise<ConversationListResult> {
  await ensureConversationsSeeded(userId, userFirstName);

  const items = Array.from(getConversationsMap().values())
    .filter((conv) => isParticipant(conv, userId))
    .sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime())
    .map((conv) => toSummary(conv, userId));

  const totalUnreadCount = items.reduce((sum, conv) => sum + conv.unreadCount, 0);
  return { items, totalUnreadCount };
}

/**
 * Returns the total unread message count for the header chat icon badge.
 */
export async function getTotalUnreadMessages(userId: string, userFirstName = 'You'): Promise<number> {
  const result = await listConversations(userId, userFirstName);
  return result.totalUnreadCount;
}

/**
 * Finds an existing conversation for `(listingId, buyerId, sellerId)` or creates a new empty one.
 * Never creates a duplicate for the same three IDs. Prevents sellers from chatting with themselves.
 * TODO: Enforce unique compound index `{ listingId: 1, buyerId: 1, sellerId: 1 }` in MongoDB.
 */
export async function getOrCreateConversation(
  userId: string,
  userFirstName: string,
  listingId: string,
): Promise<OpenConversationResult> {
  if (!isValidListingId(listingId)) {
    return { ok: false, code: 'INVALID_ID', message: 'Invalid listing ID.' };
  }

  await ensureConversationsSeeded(userId, userFirstName);

  const listing = await getListingById(listingId.trim());
  if (!listing) {
    return { ok: false, code: 'NOT_FOUND', message: 'Listing not found.' };
  }

  const sellerId = listing.seller.id;
  if (sellerId === userId) {
    return {
      ok: false,
      code: 'CANNOT_CHAT_SELF',
      message: 'You cannot start a chat on your own listing.',
    };
  }

  const existing = findConversationByKey(listing.id, userId, sellerId);
  if (existing) {
    return { ok: true, conversation: toSummary(existing, userId), isNew: false };
  }

  const id = `conv-${randomUUID().slice(0, 12)}`;
  const sellerFirstName = listing.seller.name.trim().split(/\s+/)[0] || 'Seller';
  const created: StoredConversation = {
    id,
    listingId: listing.id,
    listingTitle: listing.title,
    listingPricePaise: listing.pricePaise,
    listingImageUrl: listing.imageUrl,
    listingImageAlt: listing.imageAlt,
    listingStatus: listing.status,
    buyerId: userId,
    buyerFirstName: userFirstName,
    sellerId,
    sellerFirstName,
    unreadByBuyer: 0,
    unreadBySeller: 0,
    blockedByBuyer: false,
    blockedBySeller: false,
    lastMessageText: '',
    lastMessageAt: new Date().toISOString(),
  };

  getConversationsMap().set(id, created);
  getMessagesMap().set(id, []);
  return { ok: true, conversation: toSummary(created, userId), isNew: true };
}

/**
 * Returns paginated messages for a conversation, verifying participant-only access.
 * Never returns messages to non-participants.
 * TODO: Replace with MongoDB `messages` cursor query `{ conversationId, _id: { $lt: cursor } }`.
 */
export async function getConversationMessages(
  userId: string,
  conversationId: string,
  cursor?: string | null,
  limit = 30,
): Promise<MessageListResult | null> {
  if (!isValidConversationId(conversationId)) return null;
  const conv = getConversationsMap().get(conversationId.trim());
  if (!conv || !isParticipant(conv, userId)) return null;

  const all = getMessagesMap().get(conv.id) ?? [];
  const safeLimit = Math.min(Math.max(1, limit), 50);

  let endIndex = all.length;
  if (cursor) {
    const cursorIdx = all.findIndex((msg) => msg.id === cursor);
    if (cursorIdx !== -1) {
      endIndex = cursorIdx;
    }
  }

  const startIndex = Math.max(0, endIndex - safeLimit);
  const slice = all.slice(startIndex, endIndex);
  const hasMore = startIndex > 0;
  const nextCursor = hasMore && slice[0] ? slice[0].id : null;

  return { items: slice, nextCursor, hasMore };
}

/**
 * Sends a plain-text message from `senderId` into `conversationId`.
 * Enforces participant membership, block status, and 1..1000 character validation.
 * Never logs message contents.
 * TODO: Insert into MongoDB `messages` and update `conversations.lastMessage*` atomically.
 */
export async function sendMessage(
  senderId: string,
  conversationId: string,
  rawText: string,
): Promise<SendMessageResult> {
  if (!isValidConversationId(conversationId)) {
    return { ok: false, code: 'NOT_FOUND', message: 'Conversation not found.' };
  }

  const conv = getConversationsMap().get(conversationId.trim());
  if (!conv || !isParticipant(conv, senderId)) {
    return { ok: false, code: 'NOT_FOUND', message: 'Conversation not found.' };
  }

  if (conv.blockedByBuyer || conv.blockedBySeller) {
    return {
      ok: false,
      code: 'BLOCKED',
      message: 'Messaging is disabled because one participant has blocked the other.',
    };
  }

  const text = normalizeMessageText(rawText);
  if (text.length === 0) {
    return { ok: false, code: 'VALIDATION_FAILED', message: 'Message cannot be empty.' };
  }
  if (text.length > MAX_MESSAGE_LENGTH) {
    return {
      ok: false,
      code: 'VALIDATION_FAILED',
      message: `Message cannot exceed ${MAX_MESSAGE_LENGTH} characters.`,
    };
  }

  const nowIso = new Date().toISOString();
  const message: MessageRecord = {
    id: `msg-${randomUUID().slice(0, 12)}`,
    conversationId: conv.id,
    senderId,
    text,
    createdAt: nowIso,
    deliveryStatus: 'sent',
  };

  const list = getMessagesMap().get(conv.id) ?? [];
  list.push(message);
  getMessagesMap().set(conv.id, list);

  conv.lastMessageText = text;
  conv.lastMessageAt = nowIso;
  if (conv.buyerId === senderId) {
    conv.unreadBySeller += 1;
  } else {
    conv.unreadByBuyer += 1;
  }

  return { ok: true, message, conversation: toSummary(conv, senderId) };
}

/**
 * Marks all messages in a conversation as read for `userId`.
 */
export async function markConversationRead(
  userId: string,
  conversationId: string,
): Promise<ConversationMutationResult> {
  if (!isValidConversationId(conversationId)) {
    return { ok: false, code: 'NOT_FOUND', message: 'Conversation not found.' };
  }
  const conv = getConversationsMap().get(conversationId.trim());
  if (!conv || !isParticipant(conv, userId)) {
    return { ok: false, code: 'NOT_FOUND', message: 'Conversation not found.' };
  }

  if (conv.buyerId === userId) {
    conv.unreadByBuyer = 0;
  } else {
    conv.unreadBySeller = 0;
  }

  return { ok: true, conversation: toSummary(conv, userId) };
}

/**
 * Blocks or unblocks the other participant in a conversation.
 */
export async function setConversationBlocked(
  userId: string,
  conversationId: string,
  blocked: boolean,
): Promise<ConversationMutationResult> {
  if (!isValidConversationId(conversationId)) {
    return { ok: false, code: 'NOT_FOUND', message: 'Conversation not found.' };
  }
  const conv = getConversationsMap().get(conversationId.trim());
  if (!conv || !isParticipant(conv, userId)) {
    return { ok: false, code: 'NOT_FOUND', message: 'Conversation not found.' };
  }

  if (conv.buyerId === userId) {
    conv.blockedByBuyer = blocked;
  } else {
    conv.blockedBySeller = blocked;
  }

  return { ok: true, conversation: toSummary(conv, userId) };
}

/**
 * Records a moderation report for a conversation. Never logs message contents.
 * TODO: Persist to MongoDB `reports` collection for moderation review.
 */
export async function reportConversation(
  reporterId: string,
  conversationId: string,
  reason: MessageReportReason,
  note?: string,
): Promise<{ readonly ok: true } | { readonly ok: false; readonly code: 'NOT_FOUND'; readonly message: string }> {
  if (!isValidConversationId(conversationId)) {
    return { ok: false, code: 'NOT_FOUND', message: 'Conversation not found.' };
  }
  const conv = getConversationsMap().get(conversationId.trim());
  if (!conv || !isParticipant(conv, reporterId)) {
    return { ok: false, code: 'NOT_FOUND', message: 'Conversation not found.' };
  }

  const trimmedNote = note ? normalizeMessageText(note).slice(0, 500) : undefined;
  getReportsList().push({
    id: `rep-${randomUUID().slice(0, 10)}`,
    conversationId: conv.id,
    reporterId,
    reason,
    ...(trimmedNote ? { note: trimmedNote } : {}),
    createdAt: new Date().toISOString(),
  });

  return { ok: true };
}

/**
 * Resets all in-memory conversations, messages, and reports for unit tests.
 */
export function resetMessagesForTests(): void {
  getConversationsMap().clear();
  getMessagesMap().clear();
  getReportsList().length = 0;
  getSeededUsers().clear();
}
