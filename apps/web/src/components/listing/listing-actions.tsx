'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Flag, Heart, MessageSquare, Share2, Tag } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '../../lib/cn';
import type { ListingStatus } from '../../lib/listings/types';
import { Button } from '../ui/button';

export interface ListingActionsProps {
  listingId: string;
  listingTitle: string;
  formattedPrice: string;
  isNegotiable: boolean;
  status: ListingStatus;
  isLoggedIn: boolean;
  isOwner: boolean;
  isFavourited: boolean;
  loginCallbackUrl: string;
  onToggleFavourite: () => void;
  onOpenOffer: () => void;
  onOpenReport: () => void;
}

/**
 * Right-column desktop price card + interactive actions (Chat, Make an offer,
 * Favourite, Share, Report) or Owner management placeholders.
 */
export function ListingActions({
  listingId,
  listingTitle,
  formattedPrice,
  isNegotiable,
  status,
  isLoggedIn,
  isOwner,
  isFavourited,
  loginCallbackUrl,
  onToggleFavourite,
  onOpenOffer,
  onOpenReport,
}: ListingActionsProps) {
  const tActions = useTranslations('listing.actions');
  const tHeader = useTranslations('listing.header');
  const [liveStatus, setLiveStatus] = useState('');
  const [isMarkedSoldPreview, setIsMarkedSoldPreview] = useState(false);

  const isUnavailable = status !== 'active' || isMarkedSoldPreview;
  const chatHref = isLoggedIn
    ? `/messages?listingId=${encodeURIComponent(listingId)}`
    : loginCallbackUrl;

  const handleFavourite = () => {
    onToggleFavourite();
    if (isLoggedIn) {
      setLiveStatus(isFavourited ? tActions('favouriteRemovedStatus') : tActions('favouriteAddedStatus'));
    }
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: listingTitle, url: shareUrl });
        return;
      } catch {
        // Fall back to clipboard copy if share was cancelled or unsupported
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      setLiveStatus(tActions('linkCopied'));
    } catch {
      setLiveStatus(tActions('shareError'));
    }
  };

  return (
    <div className="space-y-4">
      <section className="rounded-md border border-border bg-surface p-4 tablet:p-5">
        {/* Price + Negotiable badge */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-price-lg font-bold text-ink tabular">{formattedPrice}</p>
          {isNegotiable && (
            <span className="inline-flex min-h-6 items-center gap-1 rounded-sm bg-primary-subtle px-2 py-0.5 text-caption font-bold text-primary">
              <Tag className="size-3" aria-hidden="true" />
              <span>{tHeader('negotiableBadge')}</span>
            </span>
          )}
        </div>

        {/* Primary & Secondary CTAs */}
        {isOwner ? (
          <div className="mt-4 space-y-2.5">
            <p className="text-body-sm font-medium text-muted">{tActions('ownerNotice')}</p>
            <Link
              href={`/sell?edit=${encodeURIComponent(listingId)}`}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-md bg-primary px-4 text-body-sm font-medium text-on-primary transition-colors duration-150 hover:bg-primary-hover"
            >
              {tActions('editListing')}
            </Link>
            <Button
              variant="secondary"
              fullWidth
              disabled={isUnavailable}
              onClick={() => {
                setIsMarkedSoldPreview(true);
                setLiveStatus(tActions('markedAsSoldToast'));
              }}
            >
              {tActions('markAsSold')}
            </Button>
          </div>
        ) : (
          <div className="mt-4 space-y-2.5">
            {isUnavailable ? (
              <Button variant="primary" size="lg" fullWidth disabled>
                <MessageSquare className="size-4" aria-hidden="true" />
                <span>{tActions('chatWithSeller')}</span>
              </Button>
            ) : (
              <Link
                href={chatHref}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-primary px-5 text-body font-medium text-on-primary transition-colors duration-150 hover:bg-primary-hover active:bg-primary-hover"
              >
                <MessageSquare className="size-4" aria-hidden="true" />
                <span>{tActions('chatWithSeller')}</span>
              </Link>
            )}

            <Button
              variant="secondary"
              size="md"
              fullWidth
              disabled={isUnavailable}
              onClick={onOpenOffer}
            >
              {tActions('makeOffer')}
            </Button>
          </div>
        )}

        {/* Favourite & Share row */}
        <div className="mt-3 grid grid-cols-2 gap-2 border-t border-border pt-3">
          <Button
            variant="tertiary"
            size="md"
            onClick={handleFavourite}
            aria-pressed={isLoggedIn ? isFavourited : undefined}
            className="border border-border text-ink hover:bg-subtle"
          >
            <Heart
              className={cn('size-4', isFavourited && 'fill-primary text-primary')}
              aria-hidden="true"
            />
            <span>{isFavourited ? tActions('favouriteRemove') : tActions('favouriteAdd')}</span>
          </Button>

          <Button
            variant="tertiary"
            size="md"
            onClick={handleShare}
            className="border border-border text-ink hover:bg-subtle"
          >
            <Share2 className="size-4" aria-hidden="true" />
            <span>{tActions('share')}</span>
          </Button>
        </div>

        {/* Polite aria-live region for Link copied / Favourite changes */}
        <p role="status" aria-live="polite" className="mt-2 min-h-5 text-center text-caption font-medium text-primary">
          {liveStatus}
        </p>
      </section>

      {!isOwner && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={onOpenReport}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-3 text-body-sm font-medium text-muted transition-colors duration-150 hover:text-error"
          >
            <Flag className="size-4" aria-hidden="true" />
            <span>{tActions('reportListing')}</span>
          </button>
        </div>
      )}
    </div>
  );
}
