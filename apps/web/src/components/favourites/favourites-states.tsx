'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { AlertCircle, Heart } from 'lucide-react';
import { Button } from '../ui/button';

/**
 * Loading skeletons matching ListingCard geometry for the Favourites grid.
 */
export function FavouritesSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading favourites"
      className="grid grid-cols-1 gap-3 tablet:grid-cols-2 tablet:gap-4 desktop:grid-cols-3 wide:grid-cols-4"
    >
      {Array.from({ length: 4 }, (_, index) => (
        <div
          key={index}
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
      ))}
    </div>
  );
}

/**
 * Empty state when a user has no saved listings yet.
 */
export function FavouritesEmptyState() {
  const t = useTranslations('favourites.empty');

  return (
    <div className="flex flex-col items-center justify-center rounded-md border border-border bg-surface px-4 py-12 text-center">
      <Heart className="size-10 text-muted" aria-hidden="true" />
      <h2 className="mt-3 text-h2 font-bold text-ink">{t('title')}</h2>
      <p className="mt-1 max-w-md text-body-sm text-muted">{t('description')}</p>
      <Link
        href="/search"
        className="mt-5 inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-5 text-body-sm font-medium text-on-primary transition-colors duration-150 hover:bg-primary-hover"
      >
        {t('browseItems')}
      </Link>
    </div>
  );
}

export interface FavouritesErrorStateProps {
  onRetry: () => void;
}

/**
 * Error banner with Retry button when loading saved listings fails.
 */
export function FavouritesErrorState({ onRetry }: FavouritesErrorStateProps) {
  const t = useTranslations('favourites.error');

  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-md border border-error bg-error-subtle px-4 py-8 text-center"
    >
      <AlertCircle className="size-8 text-error" aria-hidden="true" />
      <h2 className="mt-2 text-h3 font-bold text-ink">{t('title')}</h2>
      <p className="mt-1 max-w-md text-body-sm text-muted">{t('description')}</p>
      <Button variant="secondary" size="md" onClick={onRetry} className="mt-4 min-h-11">
        {t('retry')}
      </Button>
    </div>
  );
}
