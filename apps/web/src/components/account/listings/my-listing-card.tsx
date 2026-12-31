'use client';

import { useState } from 'react';
import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';
import { Eye, Heart, ImageOff } from 'lucide-react';
import { cn } from '../../../lib/cn';
import type { ListingStatus, ListingSummary } from '../../../lib/listings/types';
import { formatInrPaise } from '../../../lib/money';
import { ListingActions } from './listing-actions';

export interface MyListingCardProps {
  listing: ListingSummary;
  onMarkSold: (id: string) => Promise<void>;
  onRenew: (id: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const STATUS_BADGE_STYLES: Record<ListingStatus, string> = {
  active: 'bg-success-subtle text-success border-success',
  pending_review: 'bg-warning-subtle text-warning border-warning',
  sold: 'bg-info-subtle text-info border-info',
  expired: 'bg-error-subtle text-error border-error',
  draft: 'bg-subtle text-muted border-border',
  paused: 'bg-subtle text-muted border-border',
  archived: 'bg-subtle text-muted border-border',
};

/**
 * Seller management card for `/account/listings`: thumbnail with fallback, title, INR price,
 * category, city, localized posted date, status pill, optional view/save counts, and actions.
 */
export function MyListingCard({
  listing,
  onMarkSold,
  onRenew,
  onDelete,
}: MyListingCardProps) {
  const locale = useLocale();
  const tListings = useTranslations('account.listings');
  const tCategories = useTranslations('categories');
  const [imageError, setImageError] = useState(false);

  const resolvedLocale = locale === 'hi' ? 'hi-IN' : locale === 'kn' ? 'kn-IN' : 'en-IN';
  const postedDate = new Intl.DateTimeFormat(resolvedLocale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(listing.createdAt));

  const priceDisplay =
    listing.pricePaise <= 0
      ? tListings('card.freePrice')
      : formatInrPaise(listing.pricePaise);

  const showImage = Boolean(listing.imageUrl) && !imageError;

  return (
    <article className="flex flex-col gap-4 rounded-md border border-border bg-surface p-4 tablet:flex-row tablet:items-start">
      <div className="relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-md border border-border bg-subtle tablet:w-44">
        {showImage ? (
          <Image
            src={listing.imageUrl}
            alt={listing.imageAlt}
            fill
            unoptimized
            sizes="(min-width: 600px) 176px, 100vw"
            onError={() => setImageError(true)}
            className="object-cover"
          />
        ) : (
          <div className="flex size-full items-center justify-center text-muted">
            <ImageOff className="size-8" aria-hidden="true" />
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1 space-y-2.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h2 className="line-clamp-2 break-words text-h3 font-bold text-ink">
              {listing.title}
            </h2>
            <p className="mt-1 text-body font-bold text-ink tabular">{priceDisplay}</p>
          </div>

          <span
            className={cn(
              'inline-flex min-h-6 shrink-0 items-center rounded-sm border px-2 py-0.5 text-caption font-bold',
              STATUS_BADGE_STYLES[listing.status],
            )}
          >
            {tListings(`statusLabels.${listing.status}`)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-muted">
          <span>{tCategories(listing.category)}</span>
          <span>{listing.city}</span>
          <span>{tListings('card.postedOn', { date: postedDate })}</span>
          {typeof listing.viewCount === 'number' && (
            <span className="inline-flex items-center gap-1 tabular">
              <Eye className="size-3.5" aria-hidden="true" />
              <span>{tListings('card.viewsCount', { count: listing.viewCount })}</span>
            </span>
          )}
          {typeof listing.favouriteCount === 'number' && (
            <span className="inline-flex items-center gap-1 tabular">
              <Heart className="size-3.5" aria-hidden="true" />
              <span>{tListings('card.favouritesCount', { count: listing.favouriteCount })}</span>
            </span>
          )}
        </div>

        <div className="pt-1">
          <ListingActions
            listingId={listing.id}
            listingTitle={listing.title}
            status={listing.status}
            onMarkSold={onMarkSold}
            onRenew={onRenew}
            onDelete={onDelete}
          />
        </div>
      </div>
    </article>
  );
}
