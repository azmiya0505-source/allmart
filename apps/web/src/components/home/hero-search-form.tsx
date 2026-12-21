'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ChevronDown, MapPin, Search } from 'lucide-react';
import { HEADER_CATEGORIES, INDIA_PRESET_LOCATIONS } from '../../lib/mock-header-data';
import { useAuthPreview } from '../header/auth-preview-context';
import { Button } from '../ui/button';

/**
 * Hero search bar with category select, keyword input, location select, and Search button.
 * Submits to /search with selected parameters.
 */
export function HeroSearchForm() {
  const router = useRouter();
  const tHero = useTranslations('home.hero');
  const tHeader = useTranslations('header');
  const tCategories = useTranslations('categories');
  const tLocations = useTranslations('locations');
  const { location, setLocation } = useAuthPreview();

  const [category, setCategory] = useState('all');
  const [keyword, setKeyword] = useState('');

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const params = new URLSearchParams();
    const trimmed = keyword.trim();

    if (trimmed !== '') {
      params.set('q', trimmed);
    }
    if (category !== 'all') {
      params.set('category', category);
    }
    if (location.id !== 'all-india') {
      params.set('location', location.id);
    }

    const qs = params.toString();
    router.push(qs === '' ? '/search' : `/search?${qs}`);
  };

  const handleLocationChange = (nextId: string) => {
    const matched = INDIA_PRESET_LOCATIONS.find((opt) => opt.id === nextId);
    if (matched) {
      setLocation(matched);
    }
  };

  return (
    <form
      role="search"
      aria-label={tHero('searchKeywordLabel')}
      onSubmit={handleSubmit}
      className="flex flex-col gap-2 rounded-md border border-border-strong bg-surface p-2 desktop:flex-row desktop:items-stretch"
    >
      {/* Category select */}
      <div className="relative flex min-h-11 items-center rounded-md bg-subtle desktop:w-48 desktop:shrink-0">
        <select
          aria-label={tHero('searchCategoryLabel')}
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          className="h-full min-h-11 w-full cursor-pointer appearance-none rounded-md bg-transparent pl-3 pr-8 text-body-sm font-medium text-ink focus-visible:outline-offset-[-2px]"
        >
          {HEADER_CATEGORIES.map((item) => (
            <option key={item.slug} value={item.slug}>
              {item.slug === 'all' ? tHeader('allCategoriesOption') : tCategories(item.slug)}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-2.5 size-4 text-muted"
          aria-hidden="true"
        />
      </div>

      {/* Keyword input (16px prevents mobile zoom on focus) */}
      <div className="relative flex min-h-11 min-w-0 flex-1 items-center rounded-md border border-border bg-surface focus-within:border-ink desktop:border-0">
        <Search className="ml-3 size-5 shrink-0 text-muted" aria-hidden="true" />
        <input
          type="search"
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
          placeholder={tHero('searchPlaceholder')}
          aria-label={tHero('searchKeywordLabel')}
          className="min-h-11 w-full min-w-0 bg-transparent px-3 text-body text-ink placeholder:text-muted focus-visible:outline-none [&::-webkit-search-cancel-button]:appearance-none"
        />
      </div>

      {/* Location select */}
      <div className="relative flex min-h-11 items-center rounded-md bg-subtle desktop:w-44 desktop:shrink-0">
        <MapPin className="pointer-events-none absolute left-3 size-4 text-primary" aria-hidden="true" />
        <select
          aria-label={tHero('searchLocationLabel')}
          value={location.id}
          onChange={(event) => handleLocationChange(event.target.value)}
          className="h-full min-h-11 w-full cursor-pointer appearance-none rounded-md bg-transparent pl-9 pr-8 text-body-sm font-medium text-ink focus-visible:outline-offset-[-2px]"
        >
          {INDIA_PRESET_LOCATIONS.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.presetKey ? tLocations(opt.presetKey) : opt.city}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-2.5 size-4 text-muted"
          aria-hidden="true"
        />
      </div>

      <Button type="submit" variant="primary" size="md" className="w-full shrink-0 desktop:w-auto desktop:px-6">
        <Search className="size-4 shrink-0" aria-hidden="true" />
        <span>{tHero('searchButton')}</span>
      </Button>
    </form>
  );
}
