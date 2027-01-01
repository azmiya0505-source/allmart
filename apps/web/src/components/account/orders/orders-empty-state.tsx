'use client';

import { AlertTriangle, ShoppingBag } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { DealStatusFilter, DealTab } from '../../../lib/orders';
import { Button } from '../../ui/button';

export interface OrdersEmptyStateProps {
  tab: DealTab;
  filter: DealStatusFilter;
  onResetFilter: () => void;
}

/**
 * Empty state for Buying/Selling tabs or filtered views with a clear call to action.
 */
export function OrdersEmptyState({ tab, filter, onResetFilter }: OrdersEmptyStateProps) {
  const t = useTranslations('account.orders.empty');

  if (filter !== 'all') {
    return (
      <div className="rounded-xl border border-border bg-surface p-8 text-center">
        <ShoppingBag className="mx-auto h-10 w-10 text-muted" aria-hidden="true" />
        <h2 className="mt-3 text-lg font-semibold text-ink">{t('filteredTitle')}</h2>
        <p className="mt-1 text-sm text-muted">{t('filteredDescription')}</p>
        <div className="mt-5">
          <Button type="button" variant="secondary" onClick={onResetFilter} className="min-h-[44px]">
            {t('showAll')}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-surface p-8 text-center">
      <ShoppingBag className="mx-auto h-10 w-10 text-muted" aria-hidden="true" />
      <h2 className="mt-3 text-lg font-semibold text-ink">
        {tab === 'buying' ? t('buyingTitle') : t('sellingTitle')}
      </h2>
      <p className="mt-1 text-sm text-muted">
        {tab === 'buying' ? t('buyingDescription') : t('sellingDescription')}
      </p>
      <div className="mt-5">
        <Link
          href={tab === 'buying' ? '/search' : '/sell'}
          className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          {tab === 'buying' ? t('browseItems') : t('postItem')}
        </Link>
      </div>
    </div>
  );
}

export interface OrdersErrorStateProps {
  onRetry: () => void;
}

/**
 * Error banner with retry action when loading deals fails.
 */
export function OrdersErrorState({ onRetry }: OrdersErrorStateProps) {
  const t = useTranslations('account.orders.error');

  return (
    <div role="alert" className="rounded-xl border border-error bg-error-subtle p-6 text-center">
      <AlertTriangle className="mx-auto h-8 w-8 text-error" aria-hidden="true" />
      <h2 className="mt-2 text-base font-semibold text-ink">{t('title')}</h2>
      <p className="mt-1 text-sm text-muted">{t('description')}</p>
      <div className="mt-4">
        <Button type="button" variant="secondary" onClick={onRetry} className="min-h-[44px]">
          {t('retry')}
        </Button>
      </div>
    </div>
  );
}

/**
 * Loading skeleton matching deal card geometry to avoid layout shift.
 */
export function OrdersSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      {[1, 2, 3].map((item) => (
        <div
          key={item}
          className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:p-5"
        >
          <div className="h-24 w-full animate-pulse rounded-lg bg-subtle sm:w-32" />
          <div className="flex-1 space-y-3">
            <div className="h-5 w-2/3 animate-pulse rounded bg-subtle" />
            <div className="h-4 w-1/2 animate-pulse rounded bg-subtle" />
            <div className="h-9 w-40 animate-pulse rounded bg-subtle" />
          </div>
        </div>
      ))}
    </div>
  );
}
