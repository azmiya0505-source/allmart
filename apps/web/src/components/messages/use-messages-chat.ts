'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type {
  ConversationSummary,
  MessageRecord,
  MessageReportReason,
} from '../../lib/messages/types';
import { useOptionalAuthPreview } from '../header/auth-preview-context';

export interface UseMessagesChatOptions {
  readonly currentUserId: string;
  readonly initialConversations: readonly ConversationSummary[];
  readonly initialSelectedId: string | null;
  readonly initialMessages: readonly MessageRecord[];
  readonly initialHasMore: boolean;
  readonly initialNextCursor: string | null;
  readonly initialError: string | null;
}

/**
 * Single transport hook for loading conversations, paginated messages, sending (with
 * optimistic sending/sent/failed + retry), marking read, blocking, and reporting.
 * Real-time WebSocket/SSE subscriptions can be added here later without changing UI components.
 */
export function useMessagesChat({
  currentUserId,
  initialConversations,
  initialSelectedId,
  initialMessages,
  initialHasMore,
  initialNextCursor,
  initialError,
}: UseMessagesChatOptions) {
  const router = useRouter();
  const authPreview = useOptionalAuthPreview();

  const [conversations, setConversations] = useState<readonly ConversationSummary[]>(
    initialConversations,
  );
  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId);
  const [messages, setMessages] = useState<readonly MessageRecord[]>(initialMessages);
  const [hasMore, setHasMore] = useState<boolean>(initialHasMore);
  const [nextCursor, setNextCursor] = useState<string | null>(initialNextCursor);
  const [isLoadingList, setIsLoadingList] = useState(false);
  const [isLoadingThread, setIsLoadingThread] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [listError, setListError] = useState<string | null>(initialError);
  const [threadError, setThreadError] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  const selectedConversation =
    selectedId !== null ? (conversations.find((c) => c.id === selectedId) ?? null) : null;

  const syncUnreadHeader = useCallback(
    (nextList: readonly ConversationSummary[]) => {
      const total = nextList.reduce((sum, c) => sum + c.unreadCount, 0);
      authPreview?.setUnreadMessagesCount(total);
    },
    [authPreview],
  );

  const syncUrl = useCallback(
    (convId: string | null) => {
      const url = convId ? `/messages?c=${encodeURIComponent(convId)}` : '/messages';
      router.replace(url, { scroll: false });
    },
    [router],
  );

  const markRead = useCallback(
    async (conversationId: string) => {
      try {
        const res = await fetch(`/api/messages/conversations/${encodeURIComponent(conversationId)}/read`, {
          method: 'POST',
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          ok?: boolean;
          conversation?: ConversationSummary;
          totalUnreadCount?: number;
        };
        if (data.ok && data.conversation) {
          setConversations((prev) =>
            prev.map((c) => (c.id === conversationId ? data.conversation! : c)),
          );
          if (typeof data.totalUnreadCount === 'number') {
            authPreview?.setUnreadMessagesCount(data.totalUnreadCount);
          }
        }
      } catch {
        // Non-fatal: unread state will reconcile on next refresh.
      }
    },
    [authPreview],
  );

  const reloadConversations = useCallback(async () => {
    setIsLoadingList(true);
    setListError(null);
    try {
      const res = await fetch('/api/messages/conversations', { cache: 'no-store' });
      if (res.status === 401) {
        router.push('/login?callbackUrl=%2Fmessages');
        return;
      }
      const data = (await res.json()) as {
        ok?: boolean;
        items?: readonly ConversationSummary[];
        totalUnreadCount?: number;
      };
      if (!res.ok || !data.ok || !data.items) {
        setListError('LOAD_FAILED');
        return;
      }
      setConversations(data.items);
      if (typeof data.totalUnreadCount === 'number') {
        authPreview?.setUnreadMessagesCount(data.totalUnreadCount);
      }
    } catch {
      setListError('LOAD_FAILED');
    } finally {
      setIsLoadingList(false);
    }
  }, [authPreview, router]);

  const loadMessages = useCallback(
    async (conversationId: string, cursor?: string | null) => {
      const isPagination = Boolean(cursor);
      if (isPagination) {
        setIsLoadingMore(true);
      } else {
        setIsLoadingThread(true);
        setThreadError(null);
      }

      try {
        const params = new URLSearchParams({ limit: '30' });
        if (cursor) params.set('cursor', cursor);
        const res = await fetch(
          `/api/messages/conversations/${encodeURIComponent(conversationId)}/messages?${params.toString()}`,
          { cache: 'no-store' },
        );
        if (res.status === 401) {
          router.push('/login?callbackUrl=%2Fmessages');
          return;
        }
        const data = (await res.json()) as {
          ok?: boolean;
          items?: readonly MessageRecord[];
          hasMore?: boolean;
          nextCursor?: string | null;
        };
        if (!res.ok || !data.ok || !data.items) {
          if (!isPagination) setThreadError('LOAD_FAILED');
          return;
        }

        if (isPagination) {
          setMessages((prev) => [...data.items!, ...prev]);
        } else {
          setMessages(data.items);
        }
        setHasMore(Boolean(data.hasMore));
        setNextCursor(data.nextCursor ?? null);
      } catch {
        if (!isPagination) setThreadError('LOAD_FAILED');
      } finally {
        setIsLoadingThread(false);
        setIsLoadingMore(false);
      }
    },
    [router],
  );

  const selectConversation = useCallback(
    async (conversationId: string) => {
      setSelectedId(conversationId);
      setActionFeedback(null);
      syncUrl(conversationId);
      await loadMessages(conversationId);
      const target = conversations.find((c) => c.id === conversationId);
      if (target && target.unreadCount > 0) {
        await markRead(conversationId);
      }
    },
    [conversations, loadMessages, markRead, syncUrl],
  );

  const clearSelection = useCallback(() => {
    setSelectedId(null);
    setActionFeedback(null);
    syncUrl(null);
  }, [syncUrl]);

  useEffect(() => {
    if (initialSelectedId) {
      const target = initialConversations.find((c) => c.id === initialSelectedId);
      if (target && target.unreadCount > 0) {
        void markRead(initialSelectedId);
      }
    }
  }, [initialConversations, initialSelectedId, markRead]);

  const sendMessage = useCallback(
    async (rawText: string, retryMessageId?: string): Promise<boolean> => {
      if (!selectedId) return false;
      const trimmed = rawText.trim();
      if (!trimmed) return false;

      const tempId = retryMessageId ?? `temp-${Date.now()}`;
      const optimistic: MessageRecord = {
        id: tempId,
        conversationId: selectedId,
        senderId: currentUserId,
        text: trimmed,
        createdAt: new Date().toISOString(),
        deliveryStatus: 'sending',
      };

      setMessages((prev) => {
        if (retryMessageId) {
          return prev.map((m) => (m.id === retryMessageId ? optimistic : m));
        }
        return [...prev, optimistic];
      });

      try {
        const res = await fetch(
          `/api/messages/conversations/${encodeURIComponent(selectedId)}/messages`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: trimmed }),
          },
        );
        if (res.status === 401) {
          router.push(`/login?callbackUrl=${encodeURIComponent(`/messages?c=${selectedId}`)}`);
          return false;
        }
        const data = (await res.json()) as {
          ok?: boolean;
          message?: MessageRecord | string;
          conversation?: ConversationSummary;
        };
        if (!res.ok || !data.ok || typeof data.message !== 'object' || !data.message) {
          setMessages((prev) =>
            prev.map((m) => (m.id === tempId ? { ...m, deliveryStatus: 'failed' } : m)),
          );
          if (typeof data.message === 'string') {
            setActionFeedback(data.message);
          }
          return false;
        }

        const saved = data.message;
        setMessages((prev) => prev.map((m) => (m.id === tempId ? saved : m)));
        if (data.conversation) {
          setConversations((prev) => {
            const updated = prev
              .map((c) => (c.id === selectedId ? data.conversation! : c))
              .sort(
                (a, b) =>
                  new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime(),
              );
            syncUnreadHeader(updated);
            return updated;
          });
        }
        return true;
      } catch {
        setMessages((prev) =>
          prev.map((m) => (m.id === tempId ? { ...m, deliveryStatus: 'failed' } : m)),
        );
        return false;
      }
    },
    [currentUserId, router, selectedId, syncUnreadHeader],
  );

  const toggleBlock = useCallback(
    async (blocked: boolean): Promise<boolean> => {
      if (!selectedId) return false;
      try {
        const res = await fetch(
          `/api/messages/conversations/${encodeURIComponent(selectedId)}/block`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ blocked }),
          },
        );
        if (res.status === 401) {
          router.push(`/login?callbackUrl=${encodeURIComponent(`/messages?c=${selectedId}`)}`);
          return false;
        }
        const data = (await res.json()) as { ok?: boolean; conversation?: ConversationSummary };
        if (!res.ok || !data.ok || !data.conversation) {
          return false;
        }
        setConversations((prev) =>
          prev.map((c) => (c.id === selectedId ? data.conversation! : c)),
        );
        return true;
      } catch {
        return false;
      }
    },
    [router, selectedId],
  );

  const reportUser = useCallback(
    async (reason: MessageReportReason, note?: string): Promise<boolean> => {
      if (!selectedId) return false;
      try {
        const res = await fetch(
          `/api/messages/conversations/${encodeURIComponent(selectedId)}/report`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ reason, ...(note ? { note } : {}) }),
          },
        );
        if (res.status === 401) {
          router.push(`/login?callbackUrl=${encodeURIComponent(`/messages?c=${selectedId}`)}`);
          return false;
        }
        return res.ok;
      } catch {
        return false;
      }
    },
    [router, selectedId],
  );

  return {
    conversations,
    selectedId,
    selectedConversation,
    messages,
    hasMore,
    nextCursor,
    isLoadingList,
    isLoadingThread,
    isLoadingMore,
    listError,
    threadError,
    actionFeedback,
    setActionFeedback,
    reloadConversations,
    loadMoreMessages: () =>
      selectedId && nextCursor ? loadMessages(selectedId, nextCursor) : Promise.resolve(),
    selectConversation,
    clearSelection,
    sendMessage,
    toggleBlock,
    reportUser,
  };
}
