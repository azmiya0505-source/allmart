'use client';

import { AlertCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '../../lib/cn';
import {
  getCategoryAttributes,
  type AttributeValue,
  type ListingCategoryId,
} from '../../lib/categories/attributes';

export interface AttributeFieldsProps {
  category: ListingCategoryId;
  values: Readonly<Record<string, AttributeValue>>;
  fieldErrors: Readonly<Record<string, string>>;
  onChange: (key: string, value: AttributeValue) => void;
  onBlurField: (key: string) => void;
}

/**
 * Dynamically renders category-specific form controls from `CATEGORY_ATTRIBUTES`.
 * Never hardcodes fields per category.
 */
export function AttributeFields({
  category,
  values,
  fieldErrors,
  onChange,
  onBlurField,
}: AttributeFieldsProps) {
  const tSell = useTranslations('sell.detailsSection');
  const tAttrs = useTranslations('listing.attributes');

  // Condition has its own dedicated field in DetailsSection; deposit is handled in PriceFields for rental properties.
  const definitions = getCategoryAttributes(category).filter(
    (def) => def.key !== 'condition' && def.key !== 'deposit' && def.key !== 'salaryRange',
  );

  if (definitions.length === 0) {
    return null;
  }

  return (
    <fieldset className="space-y-4 border-t border-border pt-4">
      <legend className="text-h3 font-bold text-ink">{tSell('attributesHeading')}</legend>

      <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2">
        {definitions.map((def) => {
          const inputId = `sell-attr-${def.key}`;
          const error = fieldErrors[`attr.${def.key}`];
          const label = tAttrs(def.labelKey as Parameters<typeof tAttrs>[0]);
          const currentValue = values[def.key];

          if (def.type === 'boolean') {
            return (
              <div key={def.key} className="space-y-1.5">
                <label htmlFor={inputId} className="block text-body-sm font-medium text-ink">
                  {label}
                </label>
                <select
                  id={inputId}
                  value={currentValue === true ? 'true' : currentValue === false ? 'false' : ''}
                  onChange={(e) => {
                    const v = e.target.value;
                    onChange(def.key, v === '' ? undefined : v === 'true');
                  }}
                  onBlur={() => onBlurField(`attr.${def.key}`)}
                  className="min-h-11 w-full rounded-md border border-border-strong bg-surface px-3 text-body text-ink focus:border-ink focus-visible:outline-none"
                >
                  <option value="">{tSell('selectPlaceholder')}</option>
                  <option value="true">{tSell('booleanYes')}</option>
                  <option value="false">{tSell('booleanNo')}</option>
                </select>
              </div>
            );
          }

          if (def.type === 'enum' && def.options) {
            return (
              <div key={def.key} className="space-y-1.5">
                <label htmlFor={inputId} className="block text-body-sm font-medium text-ink">
                  {label}
                </label>
                <select
                  id={inputId}
                  value={typeof currentValue === 'string' ? currentValue : ''}
                  onChange={(e) => onChange(def.key, e.target.value)}
                  onBlur={() => onBlurField(`attr.${def.key}`)}
                  aria-invalid={error !== undefined || undefined}
                  aria-describedby={error ? `${inputId}-error` : undefined}
                  className={cn(
                    'min-h-11 w-full rounded-md bg-surface px-3 text-body text-ink focus-visible:outline-none',
                    error ? 'border-2 border-error' : 'border border-border-strong focus:border-ink',
                  )}
                >
                  <option value="">{tSell('selectPlaceholder')}</option>
                  {def.options.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
                {error && (
                  <p id={`${inputId}-error`} role="alert" className="flex items-start gap-1.5 text-body-sm text-error">
                    <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    <span>{error}</span>
                  </p>
                )}
              </div>
            );
          }

          return (
            <div key={def.key} className="space-y-1.5">
              <label htmlFor={inputId} className="block text-body-sm font-medium text-ink">
                {label}
                {def.unit ? ` (${def.unit})` : ''}
              </label>
              <input
                id={inputId}
                type={def.type === 'number' ? 'number' : 'text'}
                inputMode={def.type === 'number' ? 'numeric' : undefined}
                min={def.type === 'number' ? 0 : undefined}
                value={
                  typeof currentValue === 'number' || typeof currentValue === 'string'
                    ? String(currentValue)
                    : ''
                }
                onChange={(e) =>
                  onChange(
                    def.key,
                    def.type === 'number'
                      ? e.target.value === ''
                        ? ''
                        : Number(e.target.value)
                      : e.target.value,
                  )
                }
                onBlur={() => onBlurField(`attr.${def.key}`)}
                aria-invalid={error !== undefined || undefined}
                aria-describedby={error ? `${inputId}-error` : undefined}
                className={cn(
                  'min-h-11 w-full rounded-md bg-surface px-3 text-body text-ink focus-visible:outline-none',
                  def.type === 'number' && 'tabular',
                  error ? 'border-2 border-error' : 'border border-border-strong focus:border-ink',
                )}
              />
              {error && (
                <p id={`${inputId}-error`} role="alert" className="flex items-start gap-1.5 text-body-sm text-error">
                  <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </p>
              )}
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
