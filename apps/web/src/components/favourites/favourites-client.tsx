'use client';

import { useCallback, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ChevronDown, Undo2, X } from 'lucide-react';
import { cn } from '../../lib/cn';
import type { FavouriteItem } from '../../lib/favourites/types';
import { useAuthPreview } from '../header/auth-preview-context';
import { ListingCard } from '../listing/listing-card';
import { Button } from '../ui/button';
import {
  FavouritesEmptyState,
  FavouritesErrorState,
  FavouritesSkeleton,
} from './favourites-states';

type SortOption = 'recent' | 'price_asc' | 'price_desc';

export interface FavouritesClientProps {
  initialItems: readonly FavouriteItem[];
}

/**
 * Interactive Favourites page reusing `ListingCard`, synced with the shared
 * favourites store via `AuthPreviewProvider`, with sort, dynamic category filter,
 * undo on remove, muted unavailable listing badges, and loading/empty/error states.
 */
export function FavouritesClient({ initialItems }: FavouritesClientProps) {
  const router = useRouter();
  const t = useTranslations('favourites');
  const tCategories = useTranslations('categories');
  const { isLoggedIn, toggleFavourite, refreshFavourites } = useAuthPreview();

  const [items, setItems] = useState<readonly FavouriteItem[]>(initialItems);
  const [sortBy, setSortBy] = useState<SortOption>('recent');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [liveMessage, setLiveMessage] = useState('');
  const [lastRemoved, setLastRemoved] = useState<FavouriteItem | null>(null);

  const availableCategories = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const item of items) {
      if (!seen.has(item.listing.category)) {
        seen.add(item.listing.category);
        list.push(item.listing.category);
      }
    }
    return list;
  }, [items]);

  const visibleItems = useMemo(() => {
    const filtered =
      selectedCategory === 'all'
        ? items
        : items.filter((item) => item.listing.category === selectedCategory);

    const copy = [...filtered];
    if (sortBy === 'price_asc') {
      return copy.sort((a, b) => a.listing.pricePaise - b.listing.pricePaise);
    }
    if (sortBy === 'price_desc') {
      return copy.sort((a, b) => b.listing.pricePaise - a.listing.pricePaise);
    }
    return copy.sort((a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime());
  }, [items, selectedCategory, sortBy]);

  const handleRetry = useCallback(async () => {
    setIsLoading(true);
    setHasError(false);
    setActionError(null);
    try {
      const response = await fetch('/api/favourites', { cache: 'no-store' });
      if (response.status === 401) {
        router.push('/login?callbackUrl=%2Ffavourites');
        return;
      }
      const data = (await response.json()) as { ok?: boolean; items?: readonly FavouriteItem[] };
      if (!response.ok || !data.ok || !data.items) {
        setHasError(true);
        return;
      }
      setItems(data.items);
      await refreshFavourites();
    } catch {
      setHasError(true);
    } finally {
      setIsLoading(false);
    }
  }, [refreshFavourites, router]);

  const handleRemove = useCallback(
    async (listingId: string) => {
      const target = items.find((item) => item.listing.id === listingId);
      if (!target) return;

      setActionError(null);
      setItems((prev) => prev.filter((item) => item.listing.id !== listingId));
      setLastRemoved(target);
      setLiveMessage(t('removedBanner', { title: target.listing.title }));

      const result = await toggleFavourite(listingId, '/favourites');
      if (!result.ok) {
        setItems((prev) => {
          if (prev.some((i) => i.listing.id === listingId)) return prev;
          return [target, ...prev];
        });
        setLastRemoved(null);
        setActionError(result.errorMessage ?? t('error.toggleFailed'));
        setLiveMessage(result.errorMessage ?? t('error.toggleFailed'));
        return;
      }

      if (
        selectedCategory !== 'all' &&
        !items.some(
          (item) => item.listing.id !== listingId && item.listing.category === selectedCategory,
        )
      ) {
        setSelectedCategory('all');
      }
      router.refresh();
    },
    [items, router, selectedCategory, t, toggleFavourite],
  );

  const handleUndo = useCallback(async () => {
    if (!lastRemoved) return;
    const itemToRestore = lastRemoved;
    setLastRemoved(null);
    setActionError(null);

    setItems((prev) => {
      if (prev.some((i) => i.listing.id === itemToRestore.listing.id)) return prev;
      return [itemToRestore, ...prev];
    });
    setLiveMessage(t('restoredStatus', { title: itemToRestore.listing.title }));

    const result = await toggleFavourite(itemToRestore.listing.id, '/favourites');
    if (!result.ok) {
      setItems((prev) => prev.filter((item) => item.listing.id !== itemToRestore.listing.id));
      setActionError(result.errorMessage ?? t('error.toggleFailed'));
      setLiveMessage(result.errorMessage ?? t('error.toggleFailed'));
      return;
    }
    router.refresh();
  }, [lastRemoved, router, t, toggleFavourite]);

  const getUnavailableLabel = (status: FavouriteItem['status']): string | undefined => {
    if (status === 'sold') return t('statuses.sold');
    if (status === 'expired') return t('statuses.expired');
    if (status === 'archived') return t('statuses.removed');
    if (status !== 'active') return t('statuses.inactive');
    return undefined;
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="text-h1 font-bold text-ink">{t('heading')}</h1>
          <span className="rounded-sm bg-subtle px-2.5 py-0.5 text-body-sm font-medium text-muted tabular">
            {t('count', { count: items.length })}
          </span>
        </div>

        {items.length > 0 && (
          <div className="relative flex min-h-11 items-center">
            <label htmlFor="favourites-sort-select" className="sr-only">
              {t('sort.label')}
            </label>
            <select
              id="favourites-sort-select"
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value as SortOption)}
              className="min-h-11 cursor-pointer appearance-none rounded-md border border-border-strong bg-surface pl-3 pr-9 text-body-sm font-medium text-ink focus-visible:outline-offset-[-2px]"
            >
              <option value="recent">{t('sort.recent')}</option>
              <option value="price_asc">{t('sort.priceAsc')}</option>
              <option value="price_desc">{t('sort.priceDesc')}</option>
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2.5 size-4 text-muted"
              aria-hidden="true"
            />
          </div>
        )}
      </header>

      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {liveMessage}
      </div>

      {lastRemoved && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-subtle px-4 py-3 text-body-sm text-ink"
        >
          <span>{t('removedBanner', { title: lastRemoved.listing.title })}</span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => void handleUndo()}
              className="min-h-11"
            >
              <Undo2 className="size-4" aria-hidden="true" />
              <span>{t('undo')}</span>
            </Button>
            <button
              type="button"
              onClick={() => setLastRemoved(null)}
              aria-label={t('dismiss')}
              className="inline-flex size-11 items-center justify-center rounded-md text-muted hover:bg-surface hover:text-ink"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="rounded-md border border-error bg-error-subtle px-4 py-3 text-body-sm font-medium text-error"
        >
          {actionError}
        </div>
      )}

      {availableCategories.length > 1 && (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('filterLabel')}>
          <button
            type="button"
            aria-pressed={selectedCategory === 'all'}
            onClick={() => setSelectedCategory('all')}
            className={cn(
              'inline-flex min-h-11 items-center rounded-full border px-3.5 text-body-sm font-medium transition-colors duration-150',
              selectedCategory === 'all'
                ? 'border-primary bg-primary-subtle text-primary'
                : 'border-border bg-surface text-muted hover:bg-subtle hover:text-ink',
            )}
          >
            {t('filterAll')}
          </button>
          {availableCategories.map((slug) => {
            const isActive = selectedCategory === slug;
            return (
              <button
                key={slug}
                type="button"
                aria-pressed={isActive}
                onClick={() => setSelectedCategory(slug)}
                className={cn(
                  'inline-flex min-h-11 items-center rounded-full border px-3.5 text-body-sm font-medium transition-colors duration-150',
                  isActive
                    ? 'border-primary bg-primary-subtle text-primary'
                    : 'border-border bg-surface text-muted hover:bg-subtle hover:text-ink',
                )}
              >
                {tCategories(slug as Parameters<typeof tCategories>[0])}
              </button>
            );
          })}
        </div>
      )}

      {isLoading ? (
        <FavouritesSkeleton />
      ) : hasError ? (
        <FavouritesErrorState onRetry={() => void handleRetry()} />
      ) : items.length === 0 ? (
        <FavouritesEmptyState />
      ) : (
        <div className="grid grid-cols-1 gap-3 tablet:grid-cols-2 tablet:gap-4 desktop:grid-cols-3 wide:grid-cols-4">
          {visibleItems.map((item, index) => {
            const statusBadgeLabel = getUnavailableLabel(item.status);
            return (
              <ListingCard
                key={item.listing.id}
                listing={{ ...item.listing, isFavourited: true }}
                isLoggedIn={isLoggedIn}
                currentPath="/favourites"
                isPriority={index < 4}
                onToggleFavourite={(id) => void handleRemove(id)}
                {...(statusBadgeLabel ? { statusBadgeLabel, isMuted: true } : {})}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
