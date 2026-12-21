'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { AlertCircle, PackageSearch } from 'lucide-react';
import { cn } from '../../lib/cn';
import type { ApiErrorPayload, ListingSummary } from '../../lib/listings';
import { Button } from '../ui/button';
import { ListingCard } from './listing-card';

export interface ListingGridProps {
  listings: readonly ListingSummary[];
  isLoading: boolean;
  error: ApiErrorPayload | null;
  isLoggedIn: boolean;
  cityLabel: string;
  currentPath?: string;
  onRetry?: () => void;
  onToggleFavourite?: (listingId: string) => void;
  /** Optional inline promo card (e.g. "Start selling") inserted into the grid like the target layout. */
  promoSlot?: ReactNode;
  /** 0-based index where `promoSlot` should appear when rendered alongside listings. */
  promoIndex?: number;
  skeletonCount?: number;
  now?: Date;
  className?: string;
}

function ListingCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex h-full flex-col overflow-hidden rounded-md border border-border bg-surface"
    >
      <div className="aspect-[4/3] w-full animate-pulse bg-subtle" />
      <div className="flex flex-1 flex-col gap-1.5 p-2.5 tablet:p-3">
        <div className="h-5 w-1/2 animate-pulse rounded-sm bg-subtle" />
        <div className="h-3 w-2/3 animate-pulse rounded-sm bg-subtle" />
        <div className="h-4 w-full animate-pulse rounded-sm bg-subtle" />
        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          <div className="h-3 w-1/3 animate-pulse rounded-sm bg-subtle" />
          <div className="h-3 w-1/4 animate-pulse rounded-sm bg-subtle" />
        </div>
      </div>
    </div>
  );
}

/**
 * Dense responsive listing grid (2 cols mobile, 3 tablet, 4 desktop) matching the target design,
 * with skeleton loading, empty state, error + Retry state, and optional inline promo card slot.
 */
export function ListingGrid({
  listings,
  isLoading,
  error,
  isLoggedIn,
  cityLabel,
  currentPath = '/',
  onRetry,
  onToggleFavourite,
  promoSlot,
  promoIndex = 5,
  skeletonCount = 8,
  now,
  className,
}: ListingGridProps) {
  const tRecs = useTranslations('home.recommendations');

  if (isLoading) {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label={tRecs('loadingLabel')}
        className={cn(
          'grid grid-cols-2 gap-3 tablet:grid-cols-3 tablet:gap-4 desktop:grid-cols-4',
          className,
        )}
      >
        {Array.from({ length: skeletonCount }, (_, index) => (
          <ListingCardSkeleton key={index} />
        ))}
      </div>
    );
  }

  if (error !== null) {
    return (
      <div
        role="alert"
        className="flex flex-col items-center justify-center rounded-md border border-error bg-error-subtle px-4 py-8 text-center"
      >
        <AlertCircle className="size-8 text-error" aria-hidden="true" />
        <h3 className="mt-3 text-h3 font-bold text-ink">{tRecs('errorHeading')}</h3>
        <p className="mt-1 max-w-md text-body-sm text-muted">{tRecs('errorMessage')}</p>
        {onRetry !== undefined && (
          <Button variant="primary" size="md" onClick={onRetry} className="mt-4">
            {tRecs('retryButton')}
          </Button>
        )}
      </div>
    );
  }

  if (listings.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-md border border-border bg-surface px-4 py-10 text-center">
        <PackageSearch className="size-8 text-muted" aria-hidden="true" />
        <h3 className="mt-3 text-h3 font-bold text-ink">{tRecs('emptyHeading')}</h3>
        <p className="mt-1 max-w-md text-body-sm text-muted">
          {tRecs('emptyMessage', { city: cityLabel })}
        </p>
        <Link
          href="/search"
          className="mt-4 inline-flex min-h-11 items-center justify-center rounded-md border border-border-strong bg-surface px-4 text-body-sm font-medium text-ink transition-colors duration-150 hover:bg-subtle"
        >
          {tRecs('emptyAction')}
        </Link>
      </div>
    );
  }

  const shouldInsertPromo = promoSlot !== undefined && listings.length >= 4;
  const clampedPromoIndex = Math.min(Math.max(promoIndex, 0), listings.length);

  return (
    <div
      className={cn(
        'grid grid-cols-2 gap-3 tablet:grid-cols-3 tablet:gap-4 desktop:grid-cols-4',
        className,
      )}
    >
      {listings.map((listing, index) => (
        <div key={listing.id} className="contents">
          {shouldInsertPromo && index === clampedPromoIndex && promoSlot}
          <ListingCard
            listing={listing}
            isLoggedIn={isLoggedIn}
            currentPath={currentPath}
            isPriority={index < 4}
            {...(onToggleFavourite !== undefined ? { onToggleFavourite } : {})}
            {...(now !== undefined ? { now } : {})}
          />
        </div>
      ))}
      {shouldInsertPromo && clampedPromoIndex === listings.length && promoSlot}
    </div>
  );
}
