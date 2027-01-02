'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ChevronDown } from 'lucide-react';
import {
  getFeaturedListings,
  ListingsLoadError,
  type ApiErrorPayload,
  type ListingSummary,
} from '../../lib/listings';
import { useAuthPreview } from '../header/auth-preview-context';
import { ListingGrid } from './listing-grid';
import { PostAdBanner } from './post-ad-banner';

type SortOption = 'newest' | 'price_asc' | 'price_desc';

/**
 * Loads fresh recommendations for the selected city with a compact header,
 * client-side sort selector, inline "Start selling" promo card, and loading/empty/error states.
 */
export function RecommendationsSection() {
  const tRecs = useTranslations('home.recommendations');
  const tBanner = useTranslations('home.postAdBanner');
  const tLocations = useTranslations('locations');
  const { isLoggedIn, location, favouriteIds, toggleFavourite } = useAuthPreview();

  const [listings, setListings] = useState<readonly ListingSummary[]>([]);
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<ApiErrorPayload | null>(null);
  const [favouriteError, setFavouriteError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const cityLabel = location.presetKey ? tLocations(location.presetKey) : location.city;
  const isAllIndia = location.id === 'all-india';

  useEffect(() => {
    let isCancelled = false;

    const load = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const items = await getFeaturedListings(location.id, { limit: 8 });
        if (!isCancelled) {
          setListings(items);
        }
      } catch (err) {
        if (!isCancelled) {
          if (err instanceof ListingsLoadError) {
            setError(err.payload);
          } else {
            setError({
              code: 'INTERNAL_ERROR',
              message: tRecs('errorMessage'),
            });
          }
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    };

    void load();
    return () => {
      isCancelled = true;
    };
  }, [location.id, reloadToken, tRecs]);

  const sortedListings = useMemo(() => {
    const withFavState = listings.map((item) => ({
      ...item,
      isFavourited: isLoggedIn ? favouriteIds.has(item.id) : false,
    }));
    if (sortBy === 'price_asc') {
      return withFavState.sort((a, b) => a.pricePaise - b.pricePaise);
    }
    if (sortBy === 'price_desc') {
      return withFavState.sort((a, b) => b.pricePaise - a.pricePaise);
    }
    return withFavState.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }, [listings, sortBy, isLoggedIn, favouriteIds]);

  const handleToggleFavourite = useCallback(
    async (listingId: string) => {
      setFavouriteError(null);
      const result = await toggleFavourite(listingId, '/');
      if (!result.ok && result.errorMessage) {
        setFavouriteError(result.errorMessage);
      }
    },
    [toggleFavourite],
  );

  const handleRetry = useCallback(() => {
    setReloadToken((prev) => prev + 1);
  }, []);

  return (
    <section aria-labelledby="recommendations-heading">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="recommendations-heading" className="text-h2 font-bold text-ink">
            {isAllIndia ? tRecs('headingAllIndia') : tRecs('heading', { city: cityLabel })}
          </h2>
        </div>

        <div className="relative flex min-h-11 items-center">
          <label htmlFor="home-sort-select" className="sr-only">
            Sort listings
          </label>
          <select
            id="home-sort-select"
            value={sortBy}
            onChange={(event) => setSortBy(event.target.value as SortOption)}
            className="min-h-11 cursor-pointer appearance-none rounded-md border border-border-strong bg-surface pl-3 pr-9 text-body-sm font-medium text-ink focus-visible:outline-offset-[-2px]"
          >
            <option value="newest">Sort by: Freshly added</option>
            <option value="price_asc">Price: Low to high</option>
            <option value="price_desc">Price: High to low</option>
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-2.5 size-4 text-muted"
            aria-hidden="true"
          />
        </div>
      </div>

      {favouriteError && (
        <p
          role="alert"
          className="mb-3 rounded-md border border-error bg-error-subtle px-3 py-2 text-body-sm font-medium text-error"
        >
          {favouriteError}
        </p>
      )}

      <ListingGrid
        listings={sortedListings}
        isLoading={isLoading}
        error={error}
        isLoggedIn={isLoggedIn}
        cityLabel={cityLabel}
        currentPath="/"
        onRetry={handleRetry}
        onToggleFavourite={(id) => void handleToggleFavourite(id)}
        promoIndex={5}
        promoSlot={
          <PostAdBanner
            variant="inline"
            heading={tBanner('heading')}
            subtext={tBanner('subtext')}
            buttonLabel={tBanner('button')}
            href="/sell"
          />
        }
      />
    </section>
  );
}
