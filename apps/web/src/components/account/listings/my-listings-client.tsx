'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { CheckCircle2, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import type { MyListingsResult } from '../../../lib/listings/listing-store';
import type { MyListingsQuery, MyListingsSort, MyListingsTab } from '../../../lib/validators/listing';
import { Button } from '../../ui/button';
import { ListingsEmptyState, ListingsErrorState, ListingsSkeleton } from './empty-state';
import { ListingTabs } from './listing-tabs';
import { ListingToolbar } from './listing-toolbar';
import { MyListingCard } from './my-listing-card';

export interface MyListingsClientProps {
  initialData: MyListingsResult;
  initialQuery: MyListingsQuery;
}

function buildListingsUrl(query: MyListingsQuery): string {
  const params = new URLSearchParams();
  if (query.tab !== 'all') params.set('tab', query.tab);
  if (query.q !== '') params.set('q', query.q);
  if (query.sort !== 'newest') params.set('sort', query.sort);
  if (query.page > 1) params.set('page', String(query.page));
  const qs = params.toString();
  return qs ? `/account/listings?${qs}` : '/account/listings';
}

/**
 * Interactive My Listings view: keeps tab/search/sort/page in URL search params,
 * executes authenticated mutations, updates counts immediately, and handles loading/error/empty states.
 */
export function MyListingsClient({ initialData, initialQuery }: MyListingsClientProps) {
  const router = useRouter();
  const tListings = useTranslations('account.listings');
  const tFeedback = useTranslations('account.listings.feedback');
  const tPagination = useTranslations('account.listings.pagination');
  const tCommon = useTranslations('account.common');

  const [data, setData] = useState<MyListingsResult>(initialData);
  const [query, setQuery] = useState<MyListingsQuery>(initialQuery);
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    setData(initialData);
    setQuery(initialQuery);
  }, [initialData, initialQuery]);

  const fetchListings = async (nextQuery: MyListingsQuery, pushUrl = true) => {
    setQuery(nextQuery);
    setIsLoading(true);
    setHasError(false);
    if (pushUrl) {
      router.replace(buildListingsUrl(nextQuery), { scroll: false });
    }

    try {
      const params = new URLSearchParams({
        tab: nextQuery.tab,
        q: nextQuery.q,
        sort: nextQuery.sort,
        page: String(nextQuery.page),
      });
      const res = await fetch(`/api/account/listings?${params.toString()}`);
      if (res.status === 401) {
        router.replace('/login?callbackUrl=%2Faccount%2Flistings');
        return;
      }
      const json = (await res.json()) as MyListingsResult & { ok?: boolean };
      if (!res.ok || !json.ok) {
        setHasError(true);
        return;
      }
      setData(json);
    } catch {
      setHasError(true);
    } finally {
      setIsLoading(false);
    }
  };

  const runMutation = async (url: string, method: 'POST' | 'DELETE', successMsg: string) => {
    const res = await fetch(url, { method });
    if (res.status === 401) {
      router.replace('/login?callbackUrl=%2Faccount%2Flistings');
      return;
    }
    const json = (await res.json()) as { ok?: boolean; message?: string };
    if (!res.ok || !json.ok) {
      if (res.status === 429) {
        throw new Error(tCommon('rateLimitError'));
      }
      throw new Error(json.message ?? tCommon('genericError'));
    }

    setFeedback(successMsg);
    await fetchListings(query, false);
    router.refresh();
  };

  const handleSelectTab = (tab: MyListingsTab) => {
    setFeedback(null);
    void fetchListings({ ...query, tab, page: 1 });
  };

  const handleSearchChange = (q: string) => {
    setFeedback(null);
    void fetchListings({ ...query, q, page: 1 });
  };

  const handleSortChange = (sort: MyListingsSort) => {
    setFeedback(null);
    void fetchListings({ ...query, sort, page: 1 });
  };

  const handlePageChange = (page: number) => {
    setFeedback(null);
    void fetchListings({ ...query, page });
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="text-h1 font-bold text-ink">{tListings('heading')}</h1>
          <span className="rounded-sm bg-subtle px-2.5 py-0.5 text-body-sm font-medium text-muted tabular">
            {tListings('totalCount', { count: data.counts.all })}
          </span>
        </div>

        <Link
          href="/sell"
          className="inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-4 text-body-sm font-medium text-on-primary transition-colors duration-150 hover:bg-primary-hover"
        >
          <Plus className="size-4 shrink-0" aria-hidden="true" />
          <span>{tListings('postNewButton')}</span>
        </Link>
      </header>

      <ListingTabs
        activeTab={query.tab}
        counts={data.counts}
        onSelectTab={handleSelectTab}
      />

      <ListingToolbar
        searchQuery={query.q}
        sort={query.sort}
        onSearchChange={handleSearchChange}
        onSortChange={handleSortChange}
      />

      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-md border border-success bg-success-subtle px-3 py-2.5 text-body-sm text-success"
        >
          <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          <span>{feedback}</span>
        </div>
      )}

      <p className="sr-only" aria-live="polite">
        {tListings('resultsAnnouncement', { count: data.items.length, total: data.total })}
      </p>

      {hasError ? (
        <ListingsErrorState onRetry={() => void fetchListings(query, false)} />
      ) : isLoading ? (
        <ListingsSkeleton />
      ) : data.items.length === 0 ? (
        <ListingsEmptyState
          tab={query.tab}
          hasSearchQuery={query.q.trim() !== ''}
          onClearSearch={() => handleSearchChange('')}
        />
      ) : (
        <div className="space-y-4">
          {data.items.map((item) => (
            <MyListingCard
              key={item.id}
              listing={item}
              onMarkSold={(id) =>
                runMutation(
                  `/api/account/listings/${encodeURIComponent(id)}/sold`,
                  'POST',
                  tFeedback('markedSold'),
                )
              }
              onRenew={(id) =>
                runMutation(
                  `/api/account/listings/${encodeURIComponent(id)}/renew`,
                  'POST',
                  tFeedback('renewed'),
                )
              }
              onDelete={(id) =>
                runMutation(
                  `/api/account/listings/${encodeURIComponent(id)}`,
                  'DELETE',
                  tFeedback('deleted'),
                )
              }
            />
          ))}
        </div>
      )}

      {data.totalPages > 1 && !hasError && (
        <nav
          aria-label={tPagination('navLabel')}
          className="flex items-center justify-between gap-3 border-t border-border pt-4"
        >
          <Button
            variant="secondary"
            size="md"
            disabled={data.page <= 1 || isLoading}
            onClick={() => handlePageChange(data.page - 1)}
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
            <span>{tPagination('previous')}</span>
          </Button>

          <span className="text-body-sm font-medium text-muted tabular">
            {tPagination('pageOf', { page: data.page, totalPages: data.totalPages })}
          </span>

          <Button
            variant="secondary"
            size="md"
            disabled={data.page >= data.totalPages || isLoading}
            onClick={() => handlePageChange(data.page + 1)}
          >
            <span>{tPagination('next')}</span>
            <ChevronRight className="size-4" aria-hidden="true" />
          </Button>
        </nav>
      )}
    </div>
  );
}
