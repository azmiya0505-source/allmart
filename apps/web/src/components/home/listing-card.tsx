'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Heart, ImageOff, Star } from 'lucide-react';
import { cn } from '../../lib/cn';
import type { ListingSummary } from '../../lib/listings';
import { formatInrPaise } from '../../lib/money';
import { buildLoginRedirectUrl } from '../../lib/safe-redirect';
import { formatRelativeTime } from '../../lib/time';

export interface ListingCardProps {
  listing: ListingSummary;
  isLoggedIn: boolean;
  currentPath?: string;
  onToggleFavourite?: (listingId: string) => void;
  /** Loads the first row eagerly to improve LCP; remaining cards stay lazy-loaded. */
  isPriority?: boolean;
  /** Optional explicit reference timestamp for deterministic relative-time rendering in tests. */
  now?: Date;
  /** Optional status label for unavailable listings (e.g. Sold, Expired, Removed). */
  statusBadgeLabel?: string;
  /** Visually mutes unavailable listings (e.g. on Favourites page) while keeping removal active. */
  isMuted?: boolean;
  className?: string;
}

const CONDITION_LABELS: Record<ListingSummary['condition'], string> = {
  new: 'New',
  like_new: 'Like new',
  good: 'Good',
  fair: 'Fair',
};

/**
 * Classifieds listing card styled after the target dense grid:
 * edge-to-edge 4:3 image, top-left Featured pill, top-right heart button,
 * bold INR price on top, compact meta line, 2-line title, locality + relative time footer.
 */
export function ListingCard({
  listing,
  isLoggedIn,
  currentPath = '/',
  onToggleFavourite,
  isPriority = false,
  now,
  statusBadgeLabel,
  isMuted = false,
  className,
}: ListingCardProps) {
  const router = useRouter();
  const tRecs = useTranslations('home.recommendations');
  const [hasImageError, setHasImageError] = useState(false);

  const formattedPrice = formatInrPaise(listing.pricePaise);
  const relativeTime = formatRelativeTime(listing.createdAt, now);
  const conditionLabel = CONDITION_LABELS[listing.condition];
  const favouriteLabel = listing.isFavourited
    ? tRecs('removeFromFavourites', { title: listing.title })
    : tRecs('addToFavourites', { title: listing.title });

  const handleFavouriteClick = () => {
    if (!isLoggedIn) {
      router.push(buildLoginRedirectUrl(currentPath));
      return;
    }
    onToggleFavourite?.(listing.id);
  };

  return (
    <article
      className={cn(
        'group relative flex h-full flex-col overflow-hidden rounded-md border border-border bg-surface transition-colors duration-150 hover:border-border-strong',
        className,
      )}
    >
      {/* Sibling favourite button keeps interactive target outside the card link (44px hit area) */}
      <button
        type="button"
        onClick={handleFavouriteClick}
        aria-label={favouriteLabel}
        aria-pressed={isLoggedIn ? listing.isFavourited : undefined}
        className="absolute right-1 top-1 z-10 inline-flex size-11 items-center justify-center rounded-full focus-visible:outline-offset-[-2px]"
      >
        <span
          className={cn(
            'inline-flex size-8 items-center justify-center rounded-full border border-border bg-surface transition-colors duration-150 group-hover:border-border-strong hover:border-primary hover:bg-primary-subtle',
            listing.isFavourited ? 'text-primary' : 'text-ink',
          )}
        >
          <Heart
            className={cn('size-4', listing.isFavourited && 'fill-primary text-primary')}
            aria-hidden="true"
          />
        </span>
      </button>

      <Link
        href={`/item/${listing.id}`}
        className={cn(
          'flex h-full flex-col rounded-md focus-visible:outline-offset-[-2px]',
          isMuted && 'opacity-70',
        )}
      >
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-subtle">
          {hasImageError ? (
            <div
              role="img"
              aria-label={listing.imageAlt}
              className="flex size-full items-center justify-center bg-subtle text-muted"
            >
              <ImageOff className="size-8" aria-hidden="true" />
            </div>
          ) : (
            <Image
              src={listing.imageUrl}
              alt={listing.imageAlt}
              fill
              unoptimized
              priority={isPriority}
              loading={isPriority ? 'eager' : 'lazy'}
              sizes="(min-width: 1024px) 25vw, (min-width: 600px) 33vw, 50vw"
              onError={() => setHasImageError(true)}
              className="object-cover"
            />
          )}

          {statusBadgeLabel ? (
            <span className="absolute left-2 top-2 inline-flex min-h-6 items-center rounded-sm border border-border-strong bg-surface px-2 py-0.5 text-caption font-bold text-ink">
              {statusBadgeLabel}
            </span>
          ) : (
            listing.isFeatured && (
              <span className="absolute left-2 top-2 inline-flex min-h-6 items-center gap-1 rounded-sm border border-warning bg-warning-subtle px-2 py-0.5 text-caption font-bold text-warning">
                <Star className="size-3 fill-current" aria-hidden="true" />
                <span>{tRecs('featuredBadge')}</span>
              </span>
            )
          )}
        </div>

        <div className="flex flex-1 flex-col gap-1 p-2.5 tablet:p-3">
          <p className="text-body font-bold text-ink tabular">{formattedPrice}</p>
          <p className="truncate text-caption text-muted">
            {conditionLabel} · {listing.city}
          </p>
          <h3 className="line-clamp-2 text-body-sm font-regular text-ink group-hover:text-primary">
            {listing.title}
          </h3>
          <div className="mt-auto flex items-center justify-between gap-2 pt-2 text-caption text-muted">
            <span className="min-w-0 truncate">{listing.locality}</span>
            {relativeTime !== '' && (
              <span className="shrink-0 tabular">{relativeTime}</span>
            )}
          </div>
        </div>
      </Link>
    </article>
  );
}
