'use client';

import { useTranslations } from 'next-intl';
import { cn } from '../../../lib/cn';
import type { DealStatusFilter } from '../../../lib/orders';

export interface OrderStatusFilterProps {
  activeFilter: DealStatusFilter;
  onSelectFilter: (filter: DealStatusFilter) => void;
}

const FILTER_ORDER: readonly DealStatusFilter[] = [
  'all',
  'pending',
  'accepted',
  'completed',
  'closed',
];

/**
 * Status filter chips for narrowing deals within the active Buying or Selling tab.
 */
export function OrderStatusFilter({ activeFilter, onSelectFilter }: OrderStatusFilterProps) {
  const t = useTranslations('account.orders.filters');

  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('all')}>
      {FILTER_ORDER.map((filter) => {
        const isActive = activeFilter === filter;
        return (
          <button
            key={filter}
            type="button"
            aria-pressed={isActive}
            onClick={() => onSelectFilter(filter)}
            className={cn(
              'inline-flex min-h-[44px] items-center rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors',
              'inline-flex min-h-[44px] items-center rounded-full border px-3.5 py-1.5 text-base font-medium transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus',
              isActive
                ? 'border-primary bg-primary-subtle text-primary'
                : 'border-border bg-surface text-muted hover:bg-subtle hover:text-ink',
            )}
          >
            {t(filter)}
          </button>
        );
      })}
    </div>
  );
}
