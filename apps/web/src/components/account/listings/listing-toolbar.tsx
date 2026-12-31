'use client';

import { useId, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Search, X } from 'lucide-react';
import type { MyListingsSort } from '../../../lib/validators/listing';

export interface ListingToolbarProps {
  searchQuery: string;
  sort: MyListingsSort;
  onSearchChange: (nextQ: string) => void;
  onSortChange: (nextSort: MyListingsSort) => void;
}

const SORT_OPTIONS: readonly MyListingsSort[] = [
  'newest',
  'oldest',
  'price_asc',
  'price_desc',
];

/**
 * Toolbar with title search input (plus clear button) and sort selector.
 */
export function ListingToolbar({
  searchQuery,
  sort,
  onSearchChange,
  onSortChange,
}: ListingToolbarProps) {
  const tToolbar = useTranslations('account.listings.toolbar');
  const searchId = useId();
  const sortId = useId();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-3 tablet:flex-row tablet:items-center tablet:justify-between"
    >
      <div className="relative min-w-0 flex-1 tablet:max-w-sm">
        <label htmlFor={searchId} className="sr-only">
          {tToolbar('searchLabel')}
        </label>
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
          aria-hidden="true"
        />
        <input
          id={searchId}
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={tToolbar('searchPlaceholder')}
          className="min-h-11 w-full rounded-md border border-border-strong bg-surface pl-9 pr-10 text-body text-ink placeholder:text-muted focus:border-ink focus-visible:outline-none"
        />
        {searchQuery !== '' && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            aria-label={tToolbar('clearSearch')}
            className="absolute right-0 top-1/2 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-md text-muted hover:text-ink"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="flex items-center gap-2">
        <label htmlFor={sortId} className="shrink-0 text-body-sm font-medium text-muted">
          {tToolbar('sortLabel')}
        </label>
        <select
          id={sortId}
          value={sort}
          onChange={(e) => onSortChange(e.target.value as MyListingsSort)}
          className="min-h-11 rounded-md border border-border-strong bg-surface px-3 text-body-sm font-medium text-ink focus:border-ink focus-visible:outline-none"
        >
          {SORT_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>
              {tToolbar(`sortOptions.${opt}`)}
            </option>
          ))}
        </select>
      </div>
    </form>
  );
}
