'use client';

import { AlertCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '../../lib/cn';
import type { ListingCategoryId } from '../../lib/categories/attributes';
import type { ListingPriceType, ListingPriceUnit } from '../../lib/listings/types';
import { formatInrPaise } from '../../lib/money';

export interface PriceFieldsProps {
  category: ListingCategoryId;
  propertyTypeValue: unknown;
  priceType: ListingPriceType;
  priceUnit: ListingPriceUnit;
  priceRupees: string;
  salaryMinRupees: string;
  salaryMaxRupees: string;
  depositRupees: string;
  fieldErrors: Readonly<Record<string, string>>;
  onChange: (patch: {
    priceType?: ListingPriceType;
    priceUnit?: ListingPriceUnit;
    priceRupees?: string;
    salaryMinRupees?: string;
    salaryMaxRupees?: string;
    depositRupees?: string;
  }) => void;
  onBlurField: (field: string) => void;
}

/**
 * Category-aware INR price input block:
 * - Jobs: min–max monthly salary range
 * - Properties (For Rent): monthly rent + optional security deposit
 * - Services: price + per hour / per day / total selector
 * - Other categories: price in ₹ + Negotiable + Free (₹0) options
 */
export function PriceFields({
  category,
  propertyTypeValue,
  priceType,
  priceUnit,
  priceRupees,
  salaryMinRupees,
  salaryMaxRupees,
  depositRupees,
  fieldErrors,
  onChange,
  onBlurField,
}: PriceFieldsProps) {
  const tSell = useTranslations('sell.detailsSection');
  const isJob = category === 'jobs';
  const isService = category === 'services';
  const isPropertyRent = category === 'properties' && propertyTypeValue === 'For Rent';
  const isFree = priceType === 'free';

  const getPreviewText = (): string | null => {
    if (isJob) {
      const min = Number(salaryMinRupees);
      const max = Number(salaryMaxRupees);
      if (Number.isFinite(min) && Number.isFinite(max) && min > 0 && max >= min) {
        return `${formatInrPaise(min * 100)} – ${formatInrPaise(max * 100)} / month`;
      }
      return null;
    }
    if (isFree) {
      return formatInrPaise(0);
    }
    const rupees = Number(priceRupees);
    if (!Number.isFinite(rupees) || rupees <= 0) return null;
    const formatted = formatInrPaise(Math.round(rupees * 100));
    if (isPropertyRent || priceUnit === 'month') return `${formatted} / month`;
    if (priceUnit === 'hour') return `${formatted} / hour`;
    if (priceUnit === 'day') return `${formatted} / day`;
    return formatted;
  };

  const previewText = getPreviewText();

  return (
    <fieldset className="space-y-4 border-t border-border pt-4">
      <legend className="text-h3 font-bold text-ink">{tSell('priceHeading')}</legend>

      {isJob ? (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="sell-salary-min" className="block text-body-sm font-medium text-ink">
                {tSell('salaryMinLabel')}
              </label>
              <div className="flex min-h-11 items-stretch overflow-hidden rounded-md border border-border-strong bg-surface focus-within:border-ink">
                <span className="inline-flex items-center border-r border-border bg-subtle px-3 text-body font-medium text-ink">
                  ₹
                </span>
                <input
                  id="sell-salary-min"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  value={salaryMinRupees}
                  onChange={(e) => onChange({ salaryMinRupees: e.target.value })}
                  onBlur={() => onBlurField('salaryRange')}
                  className="min-h-11 w-full bg-transparent px-3 text-body text-ink tabular focus-visible:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sell-salary-max" className="block text-body-sm font-medium text-ink">
                {tSell('salaryMaxLabel')}
              </label>
              <div className="flex min-h-11 items-stretch overflow-hidden rounded-md border border-border-strong bg-surface focus-within:border-ink">
                <span className="inline-flex items-center border-r border-border bg-subtle px-3 text-body font-medium text-ink">
                  ₹
                </span>
                <input
                  id="sell-salary-max"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  value={salaryMaxRupees}
                  onChange={(e) => onChange({ salaryMaxRupees: e.target.value })}
                  onBlur={() => onBlurField('salaryRange')}
                  className="min-h-11 w-full bg-transparent px-3 text-body text-ink tabular focus-visible:outline-none"
                />
              </div>
            </div>
          </div>

          {fieldErrors.salaryRange && (
            <p role="alert" className="flex items-start gap-1.5 text-body-sm text-error">
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{fieldErrors.salaryRange}</span>
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="sell-price" className="block text-body-sm font-medium text-ink">
                {tSell('priceLabel')}
              </label>
              <div
                className={cn(
                  'flex min-h-11 items-stretch overflow-hidden rounded-md bg-surface',
                  fieldErrors.price
                    ? 'border-2 border-error'
                    : 'border border-border-strong focus-within:border-ink',
                  isFree && 'bg-subtle',
                )}
              >
                <span className="inline-flex items-center border-r border-border bg-subtle px-3 text-body font-medium text-ink">
                  ₹
                </span>
                <input
                  id="sell-price"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  disabled={isFree}
                  value={isFree ? '0' : priceRupees}
                  onChange={(e) => onChange({ priceRupees: e.target.value })}
                  onBlur={() => onBlurField('price')}
                  placeholder={tSell('pricePlaceholder')}
                  aria-invalid={fieldErrors.price !== undefined || undefined}
                  aria-describedby={fieldErrors.price ? 'sell-price-error' : undefined}
                  className="min-h-11 w-full bg-transparent px-3 text-body text-ink tabular placeholder:text-muted focus-visible:outline-none disabled:cursor-not-allowed disabled:text-disabled"
                />
              </div>
              {fieldErrors.price && (
                <p id="sell-price-error" role="alert" className="flex items-start gap-1.5 text-body-sm text-error">
                  <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <span>{fieldErrors.price}</span>
                </p>
              )}
            </div>

            {isService && (
              <div className="space-y-1.5">
                <label htmlFor="sell-price-unit" className="block text-body-sm font-medium text-ink">
                  {tSell('priceUnitLabel')}
                </label>
                <select
                  id="sell-price-unit"
                  value={priceUnit}
                  onChange={(e) => onChange({ priceUnit: e.target.value as ListingPriceUnit })}
                  className="min-h-11 w-full rounded-md border border-border-strong bg-surface px-3 text-body text-ink focus:border-ink focus-visible:outline-none"
                >
                  <option value="total">{tSell('priceUnits.total')}</option>
                  <option value="hour">{tSell('priceUnits.hour')}</option>
                  <option value="day">{tSell('priceUnits.day')}</option>
                </select>
              </div>
            )}

            {isPropertyRent && (
              <div className="space-y-1.5">
                <label htmlFor="sell-deposit" className="block text-body-sm font-medium text-ink">
                  {tSell('depositLabel')}
                </label>
                <div className="flex min-h-11 items-stretch overflow-hidden rounded-md border border-border-strong bg-surface focus-within:border-ink">
                  <span className="inline-flex items-center border-r border-border bg-subtle px-3 text-body font-medium text-ink">
                    ₹
                  </span>
                  <input
                    id="sell-deposit"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={depositRupees}
                    onChange={(e) => onChange({ depositRupees: e.target.value })}
                    onBlur={() => onBlurField('attr.deposit')}
                    className="min-h-11 w-full bg-transparent px-3 text-body text-ink tabular focus-visible:outline-none"
                  />
                </div>
                {fieldErrors['attr.deposit'] && (
                  <p role="alert" className="flex items-start gap-1.5 text-body-sm text-error">
                    <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    <span>{fieldErrors['attr.deposit']}</span>
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-4">
            <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-body-sm text-ink">
              <input
                type="checkbox"
                checked={priceType === 'negotiable'}
                disabled={isFree}
                onChange={(e) =>
                  onChange({ priceType: e.target.checked ? 'negotiable' : 'fixed' })
                }
                className="size-5 accent-primary"
              />
              <span>{tSell('negotiableLabel')}</span>
            </label>

            {!isPropertyRent && (
              <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-body-sm text-ink">
                <input
                  type="checkbox"
                  checked={isFree}
                  onChange={(e) =>
                    onChange({
                      priceType: e.target.checked ? 'free' : 'fixed',
                      priceRupees: e.target.checked ? '0' : priceRupees,
                    })
                  }
                  className="size-5 accent-primary"
                />
                <span>{tSell('freeLabel')}</span>
              </label>
            )}
          </div>
        </div>
      )}

      {previewText && (
        <p className="text-body-sm font-medium text-primary tabular">
          {tSell('pricePreview', { price: previewText })}
        </p>
      )}
    </fieldset>
  );
}
