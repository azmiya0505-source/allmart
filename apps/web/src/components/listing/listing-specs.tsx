import { useLocale, useTranslations } from 'next-intl';
import {
  formatAttributeValue,
  getCategoryAttributes,
  type ListingCategoryId,
} from '../../lib/categories/attributes';
import type { ListingDetail } from '../../lib/listings/types';

export interface ListingSpecsProps {
  category: ListingCategoryId;
  attributes: ListingDetail['attributes'];
}

/**
 * Category-driven specifications table. Loops over `CATEGORY_ATTRIBUTES[category]`
 * and hides any attribute whose value is empty, null, or undefined.
 */
export function ListingSpecs({ category, attributes }: ListingSpecsProps) {
  const locale = useLocale();
  const tSpecs = useTranslations('listing.specs');
  const tAttrs = useTranslations('listing.attributes');

  const definitions = getCategoryAttributes(category);
  const booleanLabels = { yes: tSpecs('yes'), no: tSpecs('no') };

  const rows = definitions
    .map((def) => {
      const formatted = formatAttributeValue(def, attributes[def.key], locale, booleanLabels);
      if (formatted === null) {
        return null;
      }
      return {
        key: def.key,
        label: tAttrs(def.labelKey as Parameters<typeof tAttrs>[0]),
        value: formatted,
      };
    })
    .filter((row): row is NonNullable<typeof row> => row !== null);

  if (rows.length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby="listing-specs-heading"
      className="rounded-md border border-border bg-surface p-4 tablet:p-5"
    >
      <h2 id="listing-specs-heading" className="text-h2 font-bold text-ink">
        {tSpecs('heading')}
      </h2>
      <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-3 tablet:grid-cols-2">
        {rows.map((row) => (
          <div
            key={row.key}
            className="flex flex-col gap-0.5 border-b border-border pb-2.5"
          >
            <dt className="text-caption font-medium text-muted">{row.label}</dt>
            <dd className="break-words text-body-sm font-medium text-ink">{row.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
