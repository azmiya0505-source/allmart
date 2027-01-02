import type { ListingStatus } from '../listings/types';

export type MessageDeliveryStatus = 'sending' | 'sent' | 'failed';

export type MessageReportReason =
  | 'spam'
  | 'scam_fraud'
  | 'harassment'
  | 'inappropriate'
  | 'other';

export interface MessageRecord {
  readonly id: string;
  readonly conversationId: string;
  readonly senderId: string;
  readonly text: string;
  readonly createdAt: string;
  readonly deliveryStatus: MessageDeliveryStatus;
}

export interface ConversationSummary {
  readonly id: string;
  readonly listingId: string;
  readonly listingTitle: string;
  readonly listingPricePaise: number;
  readonly listingImageUrl: string;
  readonly listingImageAlt: string;
  readonly listingStatus: ListingStatus;
  readonly buyerId: string;
  readonly sellerId: string;
  readonly otherUserId: string;
  readonly otherUserFirstName: string;
  readonly lastMessageText: string;
  readonly lastMessageAt: string;
  readonly unreadCount: number;
  readonly isBlockedByMe: boolean;
  readonly isBlockedByOther: boolean;
}

export interface ConversationListResult {
  readonly items: readonly ConversationSummary[];
  readonly totalUnreadCount: number;
}

export interface MessageListResult {
  readonly items: readonly MessageRecord[];
  readonly nextCursor: string | null;
  readonly hasMore: boolean;
}

export type OpenConversationResult =
  | { readonly ok: true; readonly conversation: ConversationSummary; readonly isNew: boolean }
  | {
      readonly ok: false;
      readonly code: 'INVALID_ID' | 'NOT_FOUND' | 'CANNOT_CHAT_SELF';
      readonly message: string;
    };

export type SendMessageResult =
  | { readonly ok: true; readonly message: MessageRecord; readonly conversation: ConversationSummary }
  | {
      readonly ok: false;
      readonly code: 'NOT_FOUND' | 'BLOCKED' | 'VALIDATION_FAILED';
      readonly message: string;
    };

export type ConversationMutationResult =
  | { readonly ok: true; readonly conversation: ConversationSummary }
  | { readonly ok: false; readonly code: 'NOT_FOUND'; readonly message: string };

export interface MessageReportRecord {
  readonly id: string;
  readonly conversationId: string;
  readonly reporterId: string;
  readonly reason: MessageReportReason;
  readonly note?: string;
  readonly createdAt: string;
}
