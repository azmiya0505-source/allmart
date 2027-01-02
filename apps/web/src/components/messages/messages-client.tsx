'use client';

import { useState } from 'react';
import { MessageSquare } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '../../lib/cn';
import type { ConversationSummary, MessageRecord, MessageReportReason } from '../../lib/messages/types';
import { ChatThread } from './chat-thread';
import { ConversationList } from './conversation-list';
import { BlockUserDialog, ReportChatDialog } from './messages-dialogs';
import { useMessagesChat } from './use-messages-chat';

export interface MessagesClientProps {
  currentUserId: string;
  initialConversations: readonly ConversationSummary[];
  initialSelectedId: string | null;
  initialMessages: readonly MessageRecord[];
  initialHasMore: boolean;
  initialNextCursor: string | null;
  initialError: string | null;
}

/**
 * Responsive split-view Messages workspace:
 * Desktop shows conversation list on the left and open chat on the right.
 * Mobile shows list first, then full-screen chat with a back button.
 */
export function MessagesClient(props: MessagesClientProps) {
  const t = useTranslations('messages');
  const chat = useMessagesChat(props);

  const [isBlockOpen, setIsBlockOpen] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [isMutating, setIsMutating] = useState(false);

  const handleConfirmBlock = async () => {
    if (!chat.selectedConversation) return;
    setIsMutating(true);
    const nextBlocked = !chat.selectedConversation.isBlockedByMe;
    const ok = await chat.toggleBlock(nextBlocked);
    setIsMutating(false);
    setIsBlockOpen(false);
    if (!ok) {
      chat.setActionFeedback(t('error.actionFailed'));
    }
  };

  const handleReportSubmit = async (reason: MessageReportReason, note?: string) => {
    setIsMutating(true);
    const ok = await chat.reportUser(reason, note);
    setIsMutating(false);
    setIsReportOpen(false);
    chat.setActionFeedback(ok ? t('reportSuccess') : t('error.actionFailed'));
  };

  const hasSelected = chat.selectedConversation !== null;

  return (
    <div className="space-y-4">
      <h1 className="text-h1 font-bold text-ink">{t('heading')}</h1>

      <div className="grid h-[calc(100dvh-14rem)] min-h-[480px] grid-cols-1 overflow-hidden rounded-md border border-border bg-surface desktop:grid-cols-12">
        <div
          className={cn(
            'min-h-0 desktop:col-span-4 desktop:block',
            hasSelected ? 'hidden' : 'block',
          )}
        >
          <ConversationList
            conversations={chat.conversations}
            selectedId={chat.selectedId}
            isLoading={chat.isLoadingList}
            error={chat.listError}
            onSelect={(id) => void chat.selectConversation(id)}
            onRetry={() => void chat.reloadConversations()}
          />
        </div>

        <div
          className={cn(
            'min-h-0 desktop:col-span-8 desktop:block',
            hasSelected ? 'block' : 'hidden',
          )}
        >
          {chat.selectedConversation ? (
            <ChatThread
              conversation={chat.selectedConversation}
              currentUserId={props.currentUserId}
              messages={chat.messages}
              hasMore={chat.hasMore}
              isLoadingThread={chat.isLoadingThread}
              isLoadingMore={chat.isLoadingMore}
              threadError={chat.threadError}
              actionFeedback={chat.actionFeedback}
              onBack={chat.clearSelection}
              onLoadMore={() => void chat.loadMoreMessages()}
              onRetryLoad={() =>
                chat.selectedId ? void chat.selectConversation(chat.selectedId) : undefined
              }
              onSend={chat.sendMessage}
              onOpenBlock={() => setIsBlockOpen(true)}
              onOpenReport={() => setIsReportOpen(true)}
            />
          ) : (
            <div className="hidden h-full flex-col items-center justify-center p-8 text-center desktop:flex">
              <MessageSquare className="size-10 text-muted" aria-hidden="true" />
              <p className="mt-3 text-body font-bold text-ink">{t('selectConversation')}</p>
            </div>
          )}
        </div>
      </div>

      {chat.selectedConversation && (
        <>
          <BlockUserDialog
            isOpen={isBlockOpen}
            otherFirstName={chat.selectedConversation.otherUserFirstName}
            isCurrentlyBlocked={chat.selectedConversation.isBlockedByMe}
            isSubmitting={isMutating}
            onConfirm={() => void handleConfirmBlock()}
            onClose={() => setIsBlockOpen(false)}
          />
          <ReportChatDialog
            isOpen={isReportOpen}
            isSubmitting={isMutating}
            onSubmit={(reason, note) => void handleReportSubmit(reason, note)}
            onClose={() => setIsReportOpen(false)}
          />
        </>
      )}
    </div>
  );
}
