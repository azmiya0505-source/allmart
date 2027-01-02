'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ImageOff, MessageSquare, Search } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { cn } from '../../lib/cn';
import { formatLocalizedRelativeTime } from '../../lib/listings/format-price';
import type { ConversationSummary } from '../../lib/messages/types';
import { Button } from '../ui/button';

export interface ConversationListProps {
  conversations: readonly ConversationSummary[];
  selectedId: string | null;
  isLoading: boolean;
  error: string | null;
  onSelect: (id: string) => void;
  onRetry: () => void;
}

function ConversationRow({
  conversation,
  isSelected,
  onSelect,
}: {
  conversation: ConversationSummary;
  isSelected: boolean;
  onSelect: (id: string) => void;
}) {
  const locale = useLocale();
  const t = useTranslations('messages');
  const [imgError, setImgError] = useState(false);

  return (
    <button
      type="button"
      onClick={() => onSelect(conversation.id)}
      aria-current={isSelected ? 'true' : undefined}
      className={cn(
        'flex w-full min-h-[72px] items-center gap-3 border-b border-border px-3 py-3 text-left transition-colors duration-150',
        isSelected ? 'bg-primary-subtle' : 'bg-surface hover:bg-subtle',
      )}
    >
      <div className="relative size-12 shrink-0 overflow-hidden rounded-md border border-border bg-subtle">
        {conversation.listingImageUrl && !imgError ? (
          <Image
            src={conversation.listingImageUrl}
            alt={conversation.listingImageAlt}
            fill
            unoptimized
            sizes="48px"
            className="object-cover"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="flex size-full items-center justify-center text-muted">
            <ImageOff className="size-5" aria-hidden="true" />
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-body-sm font-bold text-ink">
            {conversation.otherUserFirstName}
          </span>
          <span className="shrink-0 text-caption text-muted tabular">
            {formatLocalizedRelativeTime(conversation.lastMessageAt, locale)}
          </span>
        </div>
        <p className="truncate text-caption text-muted">{conversation.listingTitle}</p>
        <div className="mt-0.5 flex items-center justify-between gap-2">
          <p className="truncate text-caption text-ink">
            {conversation.lastMessageText || t('noMessagesYetPreview')}
          </p>
          {conversation.unreadCount > 0 && (
            <span className="inline-flex min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-caption font-bold text-on-primary tabular">
              {conversation.unreadCount}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}

/**
 * Left-hand searchable list of conversations with thumbnails, unread badges,
 * and empty/loading/error states.
 */
export function ConversationList({
  conversations,
  selectedId,
  isLoading,
  error,
  onSelect,
  onRetry,
}: ConversationListProps) {
  const t = useTranslations('messages');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.otherUserFirstName.toLowerCase().includes(q) ||
        c.listingTitle.toLowerCase().includes(q),
    );
  }, [conversations, search]);

  return (
    <div className="flex h-full min-h-0 flex-col border-border bg-surface desktop:border-r">
      <div className="border-b border-border p-3">
        <label htmlFor="messages-search" className="sr-only">
          {t('searchPlaceholder')}
        </label>
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            id="messages-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('searchPlaceholder')}
            className="min-h-11 w-full rounded-md border border-border-strong bg-surface pl-9 pr-3 text-body-sm text-ink"
          />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="space-y-3 p-3" aria-busy="true">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-3">
                <div className="size-12 animate-pulse rounded-md bg-subtle" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-1/2 animate-pulse rounded-sm bg-subtle" />
                  <div className="h-3 w-3/4 animate-pulse rounded-sm bg-subtle" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div role="alert" className="p-6 text-center">
            <p className="text-body-sm font-medium text-error">{t('error.loadList')}</p>
            <Button variant="secondary" size="sm" onClick={onRetry} className="mt-3 min-h-11">
              {t('error.retry')}
            </Button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-8 text-center">
            <MessageSquare className="size-8 text-muted" aria-hidden="true" />
            <p className="mt-2 text-body-sm font-bold text-ink">{t('empty.title')}</p>
            <p className="mt-1 text-caption text-muted">{t('empty.description')}</p>
            {conversations.length === 0 && (
              <Link
                href="/search"
                className="mt-4 inline-flex min-h-11 items-center rounded-md bg-primary px-4 text-body-sm font-medium text-on-primary hover:bg-primary-hover"
              >
                {t('empty.browseItems')}
              </Link>
            )}
          </div>
        ) : (
          filtered.map((conv) => (
            <ConversationRow
              key={conv.id}
              conversation={conv}
              isSelected={conv.id === selectedId}
              onSelect={onSelect}
            />
          ))
        )}
      </div>
    </div>
  );
}
