'use client';

import { AlertCircle, AlertTriangle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '../../lib/cn';
import {
  hasConditionField,
  type AttributeValue,
  type ListingCategoryId,
} from '../../lib/categories/attributes';
import type { ListingCondition, ListingPriceType, ListingPriceUnit } from '../../lib/listings/types';
import {
  detectContactInfoWarning,
  LISTING_DESCRIPTION_MAX,
  LISTING_TITLE_MAX,
} from '../../lib/validators/listing';
import { AttributeFields } from './attribute-fields';
import { PriceFields } from './price-fields';

export interface DetailsSectionProps {
  category: ListingCategoryId | '';
  title: string;
  description: string;
  condition: ListingCondition | '';
  priceType: ListingPriceType;
  priceUnit: ListingPriceUnit;
  priceRupees: string;
  salaryMinRupees: string;
  salaryMaxRupees: string;
  depositRupees: string;
  attributes: Readonly<Record<string, AttributeValue>>;
  fieldErrors: Readonly<Record<string, string>>;
  onChangeTitle: (value: string) => void;
  onChangeDescription: (value: string) => void;
  onChangeCondition: (value: ListingCondition | '') => void;
  onChangeAttribute: (key: string, value: AttributeValue) => void;
  onChangePrice: (patch: {
    priceType?: ListingPriceType;
    priceUnit?: ListingPriceUnit;
    priceRupees?: string;
    salaryMinRupees?: string;
    salaryMaxRupees?: string;
    depositRupees?: string;
  }) => void;
  onBlurField: (field: string) => void;
}

const CONDITIONS: readonly ListingCondition[] = ['new', 'like_new', 'good', 'fair'];

/**
 * Section 3: Title, plain-text Description, Condition, dynamic Category Attributes, and Price.
 */
export function DetailsSection({
  category,
  title,
  description,
  condition,
  priceType,
  priceUnit,
  priceRupees,
  salaryMinRupees,
  salaryMaxRupees,
  depositRupees,
  attributes,
  fieldErrors,
  onChangeTitle,
  onChangeDescription,
  onChangeCondition,
  onChangeAttribute,
  onChangePrice,
  onBlurField,
}: DetailsSectionProps) {
  const tSell = useTranslations('sell.detailsSection');
  const tWarnings = useTranslations('sell');

  const showCondition = category === '' || hasConditionField(category);
  const showContactWarning =
    detectContactInfoWarning(title) || detectContactInfoWarning(description);

  return (
    <section
      id="section-details"
      aria-labelledby="sell-details-heading"
      className="space-y-5 rounded-md border border-border bg-surface p-4 tablet:p-6"
    >
      <h2 id="sell-details-heading" tabIndex={-1} className="text-h2 font-bold text-ink">
        {tSell('heading')}
      </h2>

      {showContactWarning && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-md border border-warning bg-warning-subtle px-3 py-2.5 text-body-sm text-warning"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{tWarnings('contactInfoWarning')}</span>
        </div>
      )}

      {/* Title */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="sell-title" className="text-body-sm font-medium text-ink">
            {tSell('titleLabel')}
          </label>
          <span className="text-caption text-muted tabular">
            {tSell('charCount', { count: title.length, max: LISTING_TITLE_MAX })}
          </span>
        </div>
        <input
          id="sell-title"
          type="text"
          maxLength={LISTING_TITLE_MAX}
          value={title}
          onChange={(e) => onChangeTitle(e.target.value)}
          onBlur={() => onBlurField('title')}
          placeholder={tSell('titlePlaceholder')}
          aria-invalid={fieldErrors.title !== undefined || undefined}
          aria-describedby={
            [fieldErrors.title ? 'sell-title-error' : undefined, 'sell-title-helper']
              .filter(Boolean)
              .join(' ')
          }
          className={cn(
            'min-h-11 w-full rounded-md bg-surface px-3 text-body text-ink placeholder:text-muted focus-visible:outline-none',
            fieldErrors.title
              ? 'border-2 border-error'
              : 'border border-border-strong focus:border-ink',
          )}
        />
        <p id="sell-title-helper" className="text-caption text-muted">
          {tSell('titleHelper')}
        </p>
        {fieldErrors.title && (
          <p id="sell-title-error" role="alert" className="flex items-start gap-1.5 text-body-sm text-error">
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{fieldErrors.title}</span>
          </p>
        )}
      </div>

      {/* Description */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="sell-description" className="text-body-sm font-medium text-ink">
            {tSell('descriptionLabel')}
          </label>
          <span className="text-caption text-muted tabular">
            {tSell('charCount', { count: description.length, max: LISTING_DESCRIPTION_MAX })}
          </span>
        </div>
        <textarea
          id="sell-description"
          rows={4}
          maxLength={LISTING_DESCRIPTION_MAX}
          value={description}
          onChange={(e) => onChangeDescription(e.target.value)}
          onBlur={() => onBlurField('description')}
          placeholder={tSell('descriptionPlaceholder')}
          aria-invalid={fieldErrors.description !== undefined || undefined}
          aria-describedby={
            [fieldErrors.description ? 'sell-description-error' : undefined, 'sell-description-helper']
              .filter(Boolean)
              .join(' ')
          }
          className={cn(
            'w-full rounded-md bg-surface p-3 text-body text-ink placeholder:text-muted focus-visible:outline-none',
            fieldErrors.description
              ? 'border-2 border-error'
              : 'border border-border-strong focus:border-ink',
          )}
        />
        <p id="sell-description-helper" className="text-caption text-muted">
          {tSell('descriptionHelper')}
        </p>
        {fieldErrors.description && (
          <p id="sell-description-error" role="alert" className="flex items-start gap-1.5 text-body-sm text-error">
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{fieldErrors.description}</span>
          </p>
        )}
      </div>

      {/* Condition */}
      {showCondition && (
        <fieldset className="space-y-2">
          <legend className="text-body-sm font-medium text-ink">{tSell('conditionLabel')}</legend>
          <div className="grid grid-cols-2 gap-2 tablet:grid-cols-4">
            {CONDITIONS.map((item) => {
              const isSelected = condition === item;
              return (
                <button
                  key={item}
                  id={item === 'new' ? 'sell-condition' : undefined}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    onChangeCondition(item);
                  }}
                  className={cn(
                    'min-h-11 rounded-md border px-3 text-body-sm font-medium transition-colors duration-150',
                    isSelected
                      ? 'border-2 border-primary bg-primary-subtle text-primary'
                      : 'border-border-strong bg-surface text-ink hover:bg-subtle',
                  )}
                >
                  {tSell(`conditionOptions.${item}`)}
                </button>
              );
            })}
          </div>
          {fieldErrors.condition && (
            <p role="alert" className="flex items-start gap-1.5 text-body-sm text-error">
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{fieldErrors.condition}</span>
            </p>
          )}
        </fieldset>
      )}

      {/* Dynamic category-specific attributes */}
      {category !== '' && (
        <AttributeFields
          category={category}
          values={attributes}
          fieldErrors={fieldErrors}
          onChange={onChangeAttribute}
          onBlurField={onBlurField}
        />
      )}

      {/* Category-aware Price */}
      {category !== '' && (
        <PriceFields
          category={category}
          propertyTypeValue={attributes.propertyType}
          priceType={priceType}
          priceUnit={priceUnit}
          priceRupees={priceRupees}
          salaryMinRupees={salaryMinRupees}
          salaryMaxRupees={salaryMaxRupees}
          depositRupees={depositRupees}
          fieldErrors={fieldErrors}
          onChange={onChangePrice}
          onBlurField={onBlurField}
        />
      )}
    </section>
  );
}
