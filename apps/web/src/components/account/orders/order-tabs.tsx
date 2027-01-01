'use client';

import { useRef, type KeyboardEvent } from 'react';
import { useTranslations } from 'next-intl';
import { cn } from '../../../lib/cn';
import type { DealTab, DealTabCounts } from '../../../lib/orders';

export interface OrderTabsProps {
  activeTab: DealTab;
  counts: DealTabCounts;
  onSelectTab: (tab: DealTab) => void;
}

const TAB_ORDER: readonly DealTab[] = ['buying', 'selling'];

/**
 * Keyboard-navigable Buying / Selling tabs with deal counts (ArrowLeft / ArrowRight / Home / End).
 */
export function OrderTabs({ activeTab, counts, onSelectTab }: OrderTabsProps) {
  const t = useTranslations('account.orders.tabs');
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % TAB_ORDER.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + TAB_ORDER.length) % TAB_ORDER.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = TAB_ORDER.length - 1;
    }
    if (nextIndex === null) return;
    event.preventDefault();
    const nextTab = TAB_ORDER[nextIndex];
    if (!nextTab) return;
    tabRefs.current[nextIndex]?.focus();
    onSelectTab(nextTab);
  };

  return (
    <div
      role="tablist"
      aria-label={t('buying')}
      className={cn(
        'flex flex-wrap gap-2 border-b border-border pb-3 text-sm',
        'border-b border-border pb-3 text-base',
      )}
    >
      {TAB_ORDER.map((tab, index) => {
        const isSelected = activeTab === tab;
        const count = counts[tab];
        return (
          <button
            key={tab}
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            type="button"
            role="tab"
            id={`orders-tab-${tab}`}
            aria-selected={isSelected}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => onSelectTab(tab)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            className={cn(
              'inline-flex min-h-[44px] items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus',
              isSelected
                ? 'border-primary bg-primary text-on-primary'
                : 'border-border bg-surface text-ink hover:bg-subtle',
            )}
          >
            <span>{t(tab)}</span>
            <span
              className={cn(
                'inline-flex min-w-[24px] items-center justify-center rounded-full px-1.5 py-0.5 text-xs font-semibold tabular-nums',
                isSelected ? 'bg-surface/20 text-on-primary' : 'bg-subtle text-muted',
              )}
            >
              {count}
            </span>
          </button>
        );
      })}
    </div>
  );
}
