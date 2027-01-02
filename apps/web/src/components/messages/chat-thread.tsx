'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import Image from 'next/image';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  Flag,
  ImageOff,
  MoreVertical,
  RotateCcw,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { cn } from '../../lib/cn';
import { hasSafetyRiskKeyword, MAX_MESSAGE_LENGTH } from '../../lib/messages/safety';
import type { ConversationSummary, MessageRecord } from '../../lib/messages/types';
import { formatInrPaise } from '../../lib/money';
import { Button } from '../ui/button';

export interface ChatThreadProps {
  conversation: ConversationSummary;
  currentUserId: string;
  messages: readonly MessageRecord[];
  hasMore: boolean;
  isLoadingThread: boolean;
  isLoadingMore: boolean;
  threadError: string | null;
  actionFeedback: string | null;
  onBack: () => void;
  onLoadMore: () => void;
  onRetryLoad: () => void;
  onSend: (text: string, retryId?: string) => Promise<boolean>;
  onOpenBlock: () => void;
  onOpenReport: () => void;
}

function getDayKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

/**
 * Active conversation panel with listing header, Report/Block menu, safety banner,
 * plain-text bubbles with day separators, quick replies, soft scam warning, and composer.
 */
export function ChatThread({
  conversation,
  currentUserId,
  messages,
  hasMore,
  isLoadingThread,
  isLoadingMore,
  threadError,
  actionFeedback,
  onBack,
  onLoadMore,
  onRetryLoad,
  onSend,
  onOpenBlock,
  onOpenReport,
}: ChatThreadProps) {
  const t = useTranslations('messages');
  const locale = useLocale();
  const [draft, setDraft] = useState('');
  const [imgError, setImgError] = useState(false);
  const [liveMessage, setLiveMessage] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  const isBlocked = conversation.isBlockedByMe || conversation.isBlockedByOther;
  const isListingUnavailable = conversation.listingStatus !== 'active';
  const showSafetyWarning = hasSafetyRiskKeyword(draft);

  const quickReplies = [
    t('quickReplies.available'),
    t('quickReplies.negotiable'),
    t('quickReplies.meet'),
  ];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    const latest = messages[messages.length - 1];
    if (latest) {
      setLiveMessage(latest.text);
    }
  }, [messages.length, messages]);

  const handleSend = async () => {
    const trimmed = draft.trim();
    if (!trimmed || isBlocked) return;
    const textToSend = trimmed.slice(0, MAX_MESSAGE_LENGTH);
    setDraft('');
    const ok = await onSend(textToSend);
    if (!ok) {
      setDraft(textToSend);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void handleSend();
    }
  };

  const formatDayLabel = (iso: string): string => {
    const date = new Date(iso);
    return new Intl.DateTimeFormat(locale === 'en' ? 'en-IN' : `${locale}-IN`, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(date);
  };

  const formatTimeLabel = (iso: string): string => {
    return new Intl.DateTimeFormat(locale === 'en' ? 'en-IN' : `${locale}-IN`, {
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(iso));
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-page">
      {/* Chat header */}
      <div className="flex items-center justify-between gap-2 border-b border-border bg-surface px-3 py-2.5">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label={t('backToList')}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-ink hover:bg-subtle desktop:hidden"
          >
            <ArrowLeft className="size-5" aria-hidden="true" />
          </button>

          <Link
            href={`/item/${conversation.listingId}`}
            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-md hover:opacity-90"
          >
            <div className="relative size-10 shrink-0 overflow-hidden rounded-md border border-border bg-subtle">
              {conversation.listingImageUrl && !imgError ? (
                <Image
                  src={conversation.listingImageUrl}
                  alt={conversation.listingImageAlt}
                  fill
                  unoptimized
                  sizes="40px"
                  className="object-cover"
                  onError={() => setImgError(true)}
                />
              ) : (
                <div className="flex size-full items-center justify-center text-muted">
                  <ImageOff className="size-4" aria-hidden="true" />
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-body-sm font-bold text-ink">
                {conversation.otherUserFirstName} · {conversation.listingTitle}
              </p>
              <p className="text-caption font-bold text-primary tabular">
                {formatInrPaise(conversation.listingPricePaise)}
              </p>
            </div>
          </Link>
        </div>

        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              aria-label={t('menuLabel')}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-ink hover:bg-subtle"
            >
              <MoreVertical className="size-5" aria-hidden="true" />
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={4}
              className="z-dropdown min-w-[180px] rounded-md border border-border bg-surface p-1 shadow-elev-2"
            >
              <DropdownMenu.Item
                onSelect={onOpenReport}
                className="flex min-h-11 cursor-pointer items-center gap-2 rounded-sm px-3 text-body-sm text-ink outline-none hover:bg-subtle focus:bg-subtle"
              >
                <Flag className="size-4 text-muted" aria-hidden="true" />
                <span>{t('reportAction')}</span>
              </DropdownMenu.Item>
              <DropdownMenu.Item
                onSelect={onOpenBlock}
                className="flex min-h-11 cursor-pointer items-center gap-2 rounded-sm px-3 text-body-sm text-error outline-none hover:bg-error-subtle focus:bg-error-subtle"
              >
                <Ban className="size-4" aria-hidden="true" />
                <span>
                  {conversation.isBlockedByMe ? t('unblockAction') : t('blockAction')}
                </span>
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>

      {/* Safety & status banners */}
      <div className="space-y-1 border-b border-border bg-info-subtle px-3 py-2 text-caption text-info">
        <div className="flex flex-wrap items-center gap-1.5">
          <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
          <span>{t('safetyBanner')}</span>
          <Link href="/safety" className="font-bold underline">
            {t('safetyLink')}
          </Link>
        </div>
      </div>

      {isListingUnavailable && (
        <div className="border-b border-border bg-warning-subtle px-3 py-2 text-caption font-medium text-warning">
          {t('listingUnavailableBanner')}
        </div>
      )}

      {actionFeedback && (
        <div role="alert" className="border-b border-error bg-error-subtle px-3 py-2 text-caption font-medium text-error">
          {actionFeedback}
        </div>
      )}

      {/* Message history */}
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {liveMessage}
        </div>

        {hasMore && (
          <div className="mb-3 flex justify-center">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              loading={isLoadingMore}
              onClick={onLoadMore}
              className="min-h-11"
            >
              {t('loadEarlier')}
            </Button>
          </div>
        )}

        {isLoadingThread ? (
          <div className="space-y-3" aria-busy="true">
            <div className="h-10 w-2/3 animate-pulse rounded-md bg-subtle" />
            <div className="ml-auto h-10 w-1/2 animate-pulse rounded-md bg-subtle" />
          </div>
        ) : threadError ? (
          <div role="alert" className="p-6 text-center">
            <p className="text-body-sm font-medium text-error">{t('error.loadThread')}</p>
            <Button variant="secondary" size="sm" onClick={onRetryLoad} className="mt-3 min-h-11">
              {t('error.retry')}
            </Button>
          </div>
        ) : messages.length === 0 ? (
          <p className="py-8 text-center text-body-sm text-muted">{t('startConversationHint')}</p>
        ) : (
          <div className="space-y-3">
            {messages.map((msg, index) => {
              const isMine = msg.senderId === currentUserId;
              const prev = messages[index - 1];
              const showDay = !prev || getDayKey(prev.createdAt) !== getDayKey(msg.createdAt);

              return (
                <div key={msg.id}>
                  {showDay && (
                    <div className="my-3 flex justify-center">
                      <span className="rounded-full bg-subtle px-3 py-0.5 text-caption text-muted">
                        {formatDayLabel(msg.createdAt)}
                      </span>
                    </div>
                  )}

                  <div className={cn('flex flex-col', isMine ? 'items-end' : 'items-start')}>
                    <div
                      className={cn(
                        'max-w-[82%] whitespace-pre-wrap break-words rounded-md px-3.5 py-2 text-body-sm',
                        isMine
                          ? 'bg-primary text-on-primary'
                          : 'border border-border bg-surface text-ink',
                      )}
                    >
                      {msg.text}
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-caption text-muted">
                      <span className="tabular">{formatTimeLabel(msg.createdAt)}</span>
                      {isMine && msg.deliveryStatus === 'sending' && (
                        <span>{t('status.sending')}</span>
                      )}
                      {isMine && msg.deliveryStatus === 'sent' && <span>{t('status.sent')}</span>}
                      {isMine && msg.deliveryStatus === 'failed' && (
                        <button
                          type="button"
                          onClick={() => void onSend(msg.text, msg.id)}
                          className="inline-flex items-center gap-1 font-bold text-error underline"
                        >
                          <RotateCcw className="size-3" aria-hidden="true" />
                          <span>{t('status.retry')}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Composer pinned at bottom above mobile keyboard */}
      <div className="border-t border-border bg-surface p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        {isBlocked ? (
          <p className="py-2 text-center text-body-sm font-medium text-muted">
            {conversation.isBlockedByMe ? t('blockedByYou') : t('blockedByOther')}
          </p>
        ) : (
          <div className="space-y-2">
            {showSafetyWarning && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-md border border-warning bg-warning-subtle px-3 py-2 text-caption text-warning"
              >
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{t('keywordWarning')}</span>
              </div>
            )}

            <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
              {quickReplies.map((reply) => (
                <button
                  key={reply}
                  type="button"
                  onClick={() => setDraft(reply)}
                  className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-border bg-subtle px-3 text-caption font-medium text-ink hover:border-border-strong"
                >
                  {reply}
                </button>
              ))}
            </div>

            <div className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <label htmlFor="chat-composer" className="sr-only">
                  {t('composerPlaceholder')}
                </label>
                <textarea
                  id="chat-composer"
                  rows={1}
                  maxLength={MAX_MESSAGE_LENGTH}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={t('composerPlaceholder')}
                  className="max-h-28 min-h-11 w-full resize-none rounded-md border border-border-strong bg-surface px-3 py-2.5 text-body-sm text-ink"
                />
                <div className="mt-0.5 flex justify-end text-caption text-muted tabular">
                  {draft.length}/{MAX_MESSAGE_LENGTH}
                </div>
              </div>

              <button
                type="button"
                onClick={() => void handleSend()}
                disabled={!draft.trim()}
                aria-label={t('sendButton')}
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-md bg-primary text-on-primary transition-colors duration-150 hover:bg-primary-hover disabled:bg-disabled"
              >
                <Send className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
