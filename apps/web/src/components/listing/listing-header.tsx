import { useLocale, useTranslations } from 'next-intl';
import { AlertTriangle, MapPin, Star, Tag } from 'lucide-react';
import { formatListingPrice, formatLocalizedRelativeTime } from '../../lib/listings/format-price';
import type { ListingDetail } from '../../lib/listings/types';

export interface ListingHeaderProps {
  listing: ListingDetail;
}

/**
 * Listing title, category-aware price, status banners (sold/expired/paused),
 * location (locality, city, state), and localized relative posted time.
 */
export function ListingHeader({ listing }: ListingHeaderProps) {
  const locale = useLocale();
  const tHeader = useTranslations('listing.header');

  const formattedPrice = formatListingPrice(listing, {
    freePrice: tHeader('freePrice'),
    perMonth: (price) => tHeader('perMonth', { price }),
    perHour: (price) => tHeader('perHour', { price }),
    perDay: (price) => tHeader('perDay', { price }),
  });

  const relativeTime = formatLocalizedRelativeTime(listing.createdAt, locale);

  const statusBanner =
    listing.status === 'sold'
      ? { title: tHeader('soldBannerTitle'), detail: tHeader('soldBannerDetail') }
      : listing.status === 'expired'
        ? { title: tHeader('expiredBannerTitle'), detail: tHeader('expiredBannerDetail') }
        : listing.status === 'paused'
          ? { title: tHeader('pausedBannerTitle'), detail: tHeader('pausedBannerDetail') }
          : null;

  return (
    <section className="space-y-3 rounded-md border border-border bg-surface p-4 tablet:p-5">
      {statusBanner && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-md border border-warning bg-warning-subtle px-3 py-2.5 text-body-sm text-warning"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-bold">{statusBanner.title}</p>
            <p className="mt-0.5">{statusBanner.detail}</p>
          </div>
        </div>
      )}

      {/* Badges row */}
      {(listing.isFeatured || formattedPrice.isNegotiable) && (
        <div className="flex flex-wrap items-center gap-2">
          {listing.isFeatured && (
            <span className="inline-flex min-h-6 items-center gap-1 rounded-sm border border-warning bg-warning-subtle px-2 py-0.5 text-caption font-bold text-warning">
              <Star className="size-3 fill-current" aria-hidden="true" />
              <span>{tHeader('featuredBadge')}</span>
            </span>
          )}
          {formattedPrice.isNegotiable && (
            <span className="inline-flex min-h-6 items-center gap-1 rounded-sm bg-primary-subtle px-2 py-0.5 text-caption font-bold text-primary">
              <Tag className="size-3" aria-hidden="true" />
              <span>{tHeader('negotiableBadge')}</span>
            </span>
          )}
        </div>
      )}

      {/* Single H1 on the page */}
      <h1 className="break-words text-h1 font-bold text-ink">{listing.title}</h1>

      {/* Price (visible inline on mobile; also shown in desktop right price card) */}
      <p className="text-price-lg font-bold text-ink tabular desktop:hidden">
        {formattedPrice.displayText}
      </p>

      {/* Location + Posted time + ID */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-body-sm text-muted">
        <p className="flex items-center gap-1.5">
          <MapPin className="size-4 shrink-0 text-primary" aria-hidden="true" />
          <span>
            {listing.locality}, {listing.city}, {listing.state}
          </span>
        </p>
        <div className="flex flex-wrap items-center gap-3 text-caption text-muted">
          {relativeTime !== '' && <span>{tHeader('postedPrefix', { time: relativeTime })}</span>}
          <span className="tabular">{tHeader('listingId', { id: listing.id })}</span>
        </div>
      </div>
    </section>
  );
}
