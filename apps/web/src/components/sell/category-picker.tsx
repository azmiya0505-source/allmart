'use client';

import { useRef, useState, type KeyboardEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  Armchair,
  Bike,
  BookOpen,
  Briefcase,
  Building2,
  Car,
  Laptop,
  PawPrint,
  Shirt,
  Smartphone,
  Tv,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '../../lib/cn';
import {
  getCategorySubTypeDefinition,
  LISTING_CATEGORY_IDS,
  type AttributeValue,
  type ListingCategoryId,
} from '../../lib/categories/attributes';
import { Button } from '../ui/button';

const CATEGORY_ICONS: Record<ListingCategoryId, LucideIcon> = {
  mobiles: Smartphone,
  'electronics-appliances': Tv,
  'computers-laptops': Laptop,
  furniture: Armchair,
  fashion: Shirt,
  'books-sports-hobbies': BookOpen,
  'bikes-scooters': Bike,
  'cars-vehicles': Car,
  properties: Building2,
  jobs: Briefcase,
  services: Wrench,
  'pets-supplies': PawPrint,
};

export interface CategoryPickerProps {
  selectedCategory: ListingCategoryId | '';
  hasCategoryAttributes: boolean;
  subTypeValue: AttributeValue;
  error?: string | undefined;
  onSelectCategory: (next: ListingCategoryId) => void;
  onChangeSubType: (key: string, value: string) => void;
}

/**
 * Accessible radio-group category selector with keyboard arrow navigation
 * and confirmation dialog when switching away from a category with entered specs.
 */
export function CategoryPicker({
  selectedCategory,
  hasCategoryAttributes,
  subTypeValue,
  error,
  onSelectCategory,
  onChangeSubType,
}: CategoryPickerProps) {
  const tCat = useTranslations('categories');
  const tSell = useTranslations('sell.categorySection');
  const tAttrs = useTranslations('listing.attributes');

  const [pendingCategory, setPendingCategory] = useState<ListingCategoryId | null>(null);
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const handleRequestSelect = (next: ListingCategoryId) => {
    if (next === selectedCategory) return;
    if (selectedCategory !== '' && hasCategoryAttributes) {
      setPendingCategory(next);
      return;
    }
    onSelectCategory(next);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const total = LISTING_CATEGORY_IDS.length;
    let nextIndex: number | null = null;

    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (index + 1) % total;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (index - 1 + total) % total;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const targetId = LISTING_CATEGORY_IDS[nextIndex];
      buttonRefs.current[nextIndex]?.focus();
      if (targetId) {
        handleRequestSelect(targetId);
      }
    }
  };

  const subTypeDef = selectedCategory ? getCategorySubTypeDefinition(selectedCategory) : null;

  return (
    <section
      id="section-category"
      aria-labelledby="sell-category-heading"
      className="rounded-md border border-border bg-surface p-4 tablet:p-6"
    >
      <h2 id="sell-category-heading" tabIndex={-1} className="text-h2 font-bold text-ink">
        {tSell('heading')}
      </h2>

      <div
        role="radiogroup"
        aria-labelledby="sell-category-heading"
        aria-invalid={error !== undefined || undefined}
        className="mt-4 grid grid-cols-2 gap-2.5 tablet:grid-cols-3 desktop:grid-cols-4"
      >
        {LISTING_CATEGORY_IDS.map((catId, index) => {
          const Icon = CATEGORY_ICONS[catId];
          const isSelected = selectedCategory === catId;
          const tabIndex = isSelected || (selectedCategory === '' && index === 0) ? 0 : -1;

          return (
            <button
              key={catId}
              ref={(el) => {
                buttonRefs.current[index] = el;
              }}
              type="button"
              role="radio"
              aria-checked={isSelected}
              tabIndex={tabIndex}
              onClick={() => handleRequestSelect(catId)}
              onKeyDown={(e) => handleKeyDown(e, index)}
              className={cn(
                'flex min-h-14 items-center gap-2.5 rounded-md border p-3 text-left transition-colors duration-150',
                isSelected
                  ? 'border-2 border-primary bg-primary-subtle text-primary'
                  : 'border-border bg-surface text-ink hover:border-border-strong hover:bg-subtle',
              )}
            >
              <span
                className={cn(
                  'inline-flex size-9 shrink-0 items-center justify-center rounded-md',
                  isSelected ? 'bg-primary text-on-primary' : 'bg-subtle text-primary',
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <span className="min-w-0 text-body-sm font-medium leading-tight">
                {tCat(catId)}
              </span>
            </button>
          );
        })}
      </div>

      {error && (
        <p role="alert" className="mt-2 text-body-sm text-error">
          {error}
        </p>
      )}

      {subTypeDef && subTypeDef.options && (
        <div className="mt-4 max-w-sm space-y-1.5">
          <label
            htmlFor="sell-subtype"
            className="block text-body-sm font-medium text-ink"
          >
            {tSell('subTypeLabel', {
              label: tAttrs(subTypeDef.labelKey as Parameters<typeof tAttrs>[0]),
            })}
          </label>
          <select
            id="sell-subtype"
            value={typeof subTypeValue === 'string' ? subTypeValue : ''}
            onChange={(e) => onChangeSubType(subTypeDef.key, e.target.value)}
            className="min-h-11 w-full rounded-md border border-border-strong bg-surface px-3 text-body text-ink focus:border-ink focus-visible:outline-none"
          >
            <option value="">{tSell('subTypePlaceholder')}</option>
            {subTypeDef.options.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>
      )}

      <Dialog.Root
        open={pendingCategory !== null}
        onOpenChange={(open) => !open && setPendingCategory(null)}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-backdrop bg-ink/50" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-overlay w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-md border border-border bg-surface p-5 shadow-elev-2 focus:outline-none">
            <Dialog.Title className="text-h3 font-bold text-ink">
              {tSell('confirmSwitchTitle')}
            </Dialog.Title>
            <Dialog.Description className="mt-2 text-body-sm text-muted">
              {tSell('confirmSwitchDetail')}
            </Dialog.Description>
            <div className="mt-5 flex flex-col-reverse gap-2 tablet:flex-row tablet:justify-end">
              <Button variant="secondary" onClick={() => setPendingCategory(null)}>
                {tSell('confirmSwitchCancel')}
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  if (pendingCategory) {
                    onSelectCategory(pendingCategory);
                  }
                  setPendingCategory(null);
                }}
              >
                {tSell('confirmSwitchAction')}
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </section>
  );
}
