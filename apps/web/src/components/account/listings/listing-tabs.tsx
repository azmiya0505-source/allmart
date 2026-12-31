'use client';

import { useRef, type KeyboardEvent } from 'react';
import { useTranslations } from 'next-intl';
import { cn } from '../../../lib/cn';
import type { MyListingsCounts } from '../../../lib/listings/listing-store';
import type { MyListingsTab } from '../../../lib/validators/listing';

export interface ListingTabsProps {
  activeTab: MyListingsTab;
  counts: MyListingsCounts;
  onSelectTab: (tab: MyListingsTab) => void;
}

const TAB_ORDER: readonly MyListingsTab[] = [
  'all',
  'active',
  'pending',
  'sold',
  'expired',
  'draft',
];

/**
 * Keyboard-navigable status tabs with live counts (ArrowLeft / ArrowRight / Home / End).
 */
export function ListingTabs({ activeTab, counts, onSelectTab }: ListingTabsProps) {
  const tListings = useTranslations('account.listings');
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

    if (nextIndex !== null) {
      event.preventDefault();
      const targetTab = TAB_ORDER[nextIndex];
      tabRefs.current[nextIndex]?.focus();
      if (targetTab) {
        onSelectTab(targetTab);
      }
    }
  };

  return (
    <div
      role="tablist"
      aria-label={tListings('tabsAriaLabel')}
      className="no-scrollbar -mx-1 flex items-center gap-1.5 overflow-x-auto border-b border-border px-1 pb-2"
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
            aria-selected={isSelected}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => onSelectTab(tab)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            className={cn(
              'inline-flex min-h-11 shrink-0 items-center gap-2 rounded-md px-3.5 text-body-sm font-medium transition-colors duration-150',
              isSelected
                ? 'bg-primary text-on-primary'
                : 'bg-surface text-ink hover:bg-subtle',
            )}
          >
            <span>{tListings(`tabs.${tab}`)}</span>
            <span
              className={cn(
                'inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-caption font-bold tabular',
                isSelected ? 'bg-on-primary/20 text-on-primary' : 'bg-subtle text-muted',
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
