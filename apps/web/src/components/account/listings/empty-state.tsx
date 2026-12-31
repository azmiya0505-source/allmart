'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { AlertCircle, PackageOpen, Plus, SearchX } from 'lucide-react';
import type { MyListingsTab } from '../../../lib/validators/listing';
import { Button } from '../../ui/button';

export interface ListingsEmptyStateProps {
  tab: MyListingsTab;
  hasSearchQuery: boolean;
  onClearSearch: () => void;
}

/**
 * Empty state for each status tab and for no-search-results.
 */
export function ListingsEmptyState({
  tab,
  hasSearchQuery,
  onClearSearch,
}: ListingsEmptyStateProps) {
  const tEmpty = useTranslations('account.listings.empty');
  const tListings = useTranslations('account.listings');

  if (hasSearchQuery) {
    return (
      <section className="flex flex-col items-center rounded-md border border-border bg-surface p-8 text-center">
        <span className="inline-flex size-12 items-center justify-center rounded-full bg-subtle text-muted">
          <SearchX className="size-6" aria-hidden="true" />
        </span>
        <h2 className="mt-3 text-h3 font-bold text-ink">{tEmpty('noSearchTitle')}</h2>
        <p className="mt-1 max-w-md text-body-sm text-muted">{tEmpty('noSearchDetail')}</p>
        <Button variant="secondary" className="mt-4" onClick={onClearSearch}>
          {tEmpty('clearSearchButton')}
        </Button>
      </section>
    );
  }

  return (
    <section className="flex flex-col items-center rounded-md border border-border bg-surface p-8 text-center">
      <span className="inline-flex size-12 items-center justify-center rounded-full bg-subtle text-muted">
        <PackageOpen className="size-6" aria-hidden="true" />
      </span>
      <h2 className="mt-3 text-h3 font-bold text-ink">{tEmpty(`${tab}Title`)}</h2>
      <p className="mt-1 max-w-md text-body-sm text-muted">{tEmpty(`${tab}Detail`)}</p>
      {tab === 'all' && (
        <Link
          href="/sell"
          className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-5 text-body-sm font-medium text-on-primary transition-colors duration-150 hover:bg-primary-hover"
        >
          <Plus className="size-4" aria-hidden="true" />
          <span>{tListings('postNewButton')}</span>
        </Link>
      )}
    </section>
  );
}

export function ListingsErrorState({ onRetry }: { onRetry: () => void }) {
  const tErr = useTranslations('account.listings.errorState');
  return (
    <section
      role="alert"
      className="flex flex-col items-center rounded-md border border-error bg-error-subtle p-8 text-center text-error"
    >
      <AlertCircle className="size-8" aria-hidden="true" />
      <h2 className="mt-3 text-h3 font-bold">{tErr('heading')}</h2>
      <p className="mt-1 max-w-md text-body-sm">{tErr('detail')}</p>
      <Button variant="secondary" className="mt-4" onClick={onRetry}>
        {tErr('retry')}
      </Button>
    </section>
  );
}

export function ListingsSkeleton() {
  return (
    <div aria-hidden="true" className="space-y-4">
      {[1, 2, 3].map((item) => (
        <div
          key={item}
          className="flex flex-col gap-4 rounded-md border border-border bg-surface p-4 tablet:flex-row"
        >
          <div className="aspect-[4/3] w-full animate-pulse rounded-md bg-subtle tablet:w-44" />
          <div className="flex-1 space-y-3">
            <div className="h-5 w-2/3 animate-pulse rounded-sm bg-subtle" />
            <div className="h-4 w-1/4 animate-pulse rounded-sm bg-subtle" />
            <div className="h-4 w-1/2 animate-pulse rounded-sm bg-subtle" />
            <div className="flex gap-2 pt-2">
              <div className="h-11 w-24 animate-pulse rounded-md bg-subtle" />
              <div className="h-11 w-28 animate-pulse rounded-md bg-subtle" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
