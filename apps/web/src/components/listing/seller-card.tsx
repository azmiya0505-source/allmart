import Link from 'next/link';
import { ChevronRight, Clock, ShieldCheck } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import type { SellerSummary } from '../../lib/listings/types';

export interface SellerCardProps {
  seller: SellerSummary;
}

/**
 * Public seller summary card. Never renders phone number or email in HTML.
 */
export function SellerCard({ seller }: SellerCardProps) {
  const locale = useLocale();
  const tSeller = useTranslations('listing.seller');

  const resolvedLocale = locale === 'hi' ? 'hi-IN' : locale === 'kn' ? 'kn-IN' : 'en-IN';
  const memberSinceDate = new Intl.DateTimeFormat(resolvedLocale, {
    month: 'short',
    year: 'numeric',
  }).format(new Date(seller.memberSince));

  return (
    <section
      aria-labelledby="seller-card-heading"
      className="rounded-md border border-border bg-surface p-4 tablet:p-5"
    >
      <h2 id="seller-card-heading" className="text-body-sm font-bold text-muted">
        {tSeller('heading')}
      </h2>

      <div className="mt-3 flex items-center gap-3">
        <span
          aria-hidden="true"
          className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-primary-subtle text-body font-bold text-primary"
        >
          {seller.initials}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-body font-bold text-ink">{seller.name}</p>
            {seller.isVerified && (
              <span className="inline-flex items-center gap-1 rounded-sm bg-success-subtle px-2 py-0.5 text-caption font-bold text-success">
                <ShieldCheck className="size-3.5" aria-hidden="true" />
                <span>{tSeller('verifiedBadge')}</span>
              </span>
            )}
          </div>
          <p className="mt-0.5 text-caption text-muted">
            {tSeller('memberSince', { date: memberSinceDate })}
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-border pt-3 text-caption text-muted">
        <span className="inline-flex items-center gap-1.5 rounded-sm bg-subtle px-2.5 py-1 font-medium text-ink">
          <Clock className="size-3.5 text-primary" aria-hidden="true" />
          <span>{tSeller('responseTime', { minutes: seller.responseTimeMinutes })}</span>
        </span>
        <span className="tabular">
          {tSeller('activeListings', { count: seller.activeListingsCount })}
        </span>
      </div>

      <Link
        href={`/search?seller=${encodeURIComponent(seller.id)}`}
        className="mt-3 flex min-h-11 items-center justify-between rounded-md border border-border px-3 text-body-sm font-medium text-primary transition-colors duration-150 hover:bg-subtle"
      >
        <span>{tSeller('viewListings')}</span>
        <ChevronRight className="size-4" aria-hidden="true" />
      </Link>
    </section>
  );
}
