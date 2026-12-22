import type { CategoryMessageKey } from '../mock-header-data';

export type ListingCategoryId = Exclude<CategoryMessageKey, 'all'>;

export type AttributeInputType = 'text' | 'number' | 'enum' | 'boolean';

export type AttributeValue = string | number | boolean | null | undefined;

export type AttributeFormatter = (
  value: string | number | boolean,
  locale: string,
  booleanLabels?: { yes: string; no: string },
) => string;

export interface CategoryAttributeDefinition {
  readonly key: string;
  /** Key under `listing.attributes.*` in messages. */
  readonly labelKey: string;
  readonly type: AttributeInputType;
  readonly unit?: string;
  readonly options?: readonly string[];
  readonly formatter?: AttributeFormatter;
}

const formatNumberIndian: AttributeFormatter = (value, locale) => {
  if (typeof value === 'number') {
    const resolvedLocale = locale === 'hi' ? 'hi-IN' : locale === 'kn' ? 'kn-IN' : 'en-IN';
    return new Intl.NumberFormat(resolvedLocale).format(value);
  }
  return String(value);
};

const formatKmDriven: AttributeFormatter = (value, locale) => {
  if (typeof value === 'number') {
    const resolvedLocale = locale === 'hi' ? 'hi-IN' : locale === 'kn' ? 'kn-IN' : 'en-IN';
    return `${new Intl.NumberFormat(resolvedLocale).format(value)} km`;
  }
  return String(value);
};

const formatSqFt: AttributeFormatter = (value, locale) => {
  if (typeof value === 'number') {
    const resolvedLocale = locale === 'hi' ? 'hi-IN' : locale === 'kn' ? 'kn-IN' : 'en-IN';
    return `${new Intl.NumberFormat(resolvedLocale).format(value)} sq ft`;
  }
  return String(value);
};

const formatInrRupees: AttributeFormatter = (value) => {
  if (typeof value === 'number') {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(value);
  }
  return String(value);
};

const formatBoolean: AttributeFormatter = (value, _locale, booleanLabels) => {
  if (typeof value === 'boolean') {
    if (booleanLabels) {
      return value ? booleanLabels.yes : booleanLabels.no;
    }
    return value ? 'Yes' : 'No';
  }
  return String(value);
};

/**
 * Single source of truth for per-category listing attributes.
 * Drives the Listing Detail specs table and future Post an Item / Search filter forms.
 */
export const CATEGORY_ATTRIBUTES: Record<ListingCategoryId, readonly CategoryAttributeDefinition[]> = {
  mobiles: [
    { key: 'brand', labelKey: 'brand', type: 'text' },
    { key: 'model', labelKey: 'model', type: 'text' },
    { key: 'storage', labelKey: 'storage', type: 'text' },
    { key: 'ram', labelKey: 'ram', type: 'text' },
    { key: 'color', labelKey: 'color', type: 'text' },
    { key: 'condition', labelKey: 'condition', type: 'enum' },
    { key: 'warrantyLeft', labelKey: 'warrantyLeft', type: 'text' },
    { key: 'accessories', labelKey: 'accessories', type: 'text' },
  ],
  'electronics-appliances': [
    { key: 'brand', labelKey: 'brand', type: 'text' },
    { key: 'type', labelKey: 'type', type: 'text' },
    { key: 'age', labelKey: 'age', type: 'text' },
    { key: 'condition', labelKey: 'condition', type: 'enum' },
    { key: 'warrantyLeft', labelKey: 'warrantyLeft', type: 'text' },
  ],
  'computers-laptops': [
    { key: 'brand', labelKey: 'brand', type: 'text' },
    { key: 'processor', labelKey: 'processor', type: 'text' },
    { key: 'ram', labelKey: 'ram', type: 'text' },
    { key: 'storage', labelKey: 'storage', type: 'text' },
    { key: 'screenSize', labelKey: 'screenSize', type: 'text' },
    { key: 'condition', labelKey: 'condition', type: 'enum' },
  ],
  furniture: [
    { key: 'type', labelKey: 'type', type: 'text' },
    { key: 'material', labelKey: 'material', type: 'text' },
    { key: 'dimensions', labelKey: 'dimensions', type: 'text' },
    { key: 'condition', labelKey: 'condition', type: 'enum' },
    { key: 'age', labelKey: 'age', type: 'text' },
  ],
  fashion: [
    { key: 'type', labelKey: 'type', type: 'text' },
    { key: 'brand', labelKey: 'brand', type: 'text' },
    { key: 'size', labelKey: 'size', type: 'text' },
    { key: 'gender', labelKey: 'gender', type: 'enum', options: ['Men', 'Women', 'Unisex', 'Kids'] },
    { key: 'condition', labelKey: 'condition', type: 'enum' },
  ],
  'books-sports-hobbies': [
    { key: 'type', labelKey: 'type', type: 'text' },
    { key: 'authorBrand', labelKey: 'authorBrand', type: 'text' },
    { key: 'condition', labelKey: 'condition', type: 'enum' },
  ],
  'bikes-scooters': [
    { key: 'brand', labelKey: 'brand', type: 'text' },
    { key: 'model', labelKey: 'model', type: 'text' },
    { key: 'year', labelKey: 'year', type: 'number' },
    { key: 'kmDriven', labelKey: 'kmDriven', type: 'number', unit: 'km', formatter: formatKmDriven },
    { key: 'fuel', labelKey: 'fuel', type: 'enum', options: ['Petrol', 'Electric', 'CNG'] },
    { key: 'owners', labelKey: 'owners', type: 'number', formatter: formatNumberIndian },
    { key: 'registrationState', labelKey: 'registrationState', type: 'text' },
  ],
  'cars-vehicles': [
    { key: 'brand', labelKey: 'brand', type: 'text' },
    { key: 'model', labelKey: 'model', type: 'text' },
    { key: 'year', labelKey: 'year', type: 'number' },
    { key: 'kmDriven', labelKey: 'kmDriven', type: 'number', unit: 'km', formatter: formatKmDriven },
    { key: 'fuel', labelKey: 'fuel', type: 'enum', options: ['Petrol', 'Diesel', 'CNG', 'Electric', 'Hybrid'] },
    { key: 'transmission', labelKey: 'transmission', type: 'enum', options: ['Manual', 'Automatic'] },
    { key: 'owners', labelKey: 'owners', type: 'number', formatter: formatNumberIndian },
    { key: 'registrationState', labelKey: 'registrationState', type: 'text' },
    { key: 'insuranceValidTill', labelKey: 'insuranceValidTill', type: 'text' },
  ],
  properties: [
    { key: 'propertyType', labelKey: 'propertyType', type: 'enum', options: ['For Rent', 'For Sale'] },
    { key: 'bhk', labelKey: 'bhk', type: 'text' },
    { key: 'areaSqFt', labelKey: 'areaSqFt', type: 'number', unit: 'sq ft', formatter: formatSqFt },
    {
      key: 'furnishing',
      labelKey: 'furnishing',
      type: 'enum',
      options: ['Furnished', 'Semi-Furnished', 'Unfurnished'],
    },
    { key: 'floor', labelKey: 'floor', type: 'text' },
    { key: 'availability', labelKey: 'availability', type: 'text' },
    { key: 'deposit', labelKey: 'deposit', type: 'number', unit: 'INR', formatter: formatInrRupees },
  ],
  jobs: [
    { key: 'jobType', labelKey: 'jobType', type: 'enum', options: ['Full-time', 'Part-time', 'Contract', 'Internship'] },
    { key: 'salaryRange', labelKey: 'salaryRange', type: 'text' },
    { key: 'experience', labelKey: 'experience', type: 'text' },
    { key: 'company', labelKey: 'company', type: 'text' },
    { key: 'locationType', labelKey: 'locationType', type: 'enum', options: ['On-site', 'Hybrid', 'Remote'] },
  ],
  services: [
    { key: 'serviceType', labelKey: 'serviceType', type: 'text' },
    { key: 'pricingUnit', labelKey: 'pricingUnit', type: 'enum', options: ['Per hour', 'Per day', 'Per visit', 'Fixed'] },
    { key: 'experience', labelKey: 'experience', type: 'text' },
    { key: 'serviceArea', labelKey: 'serviceArea', type: 'text' },
  ],
  'pets-supplies': [
    { key: 'type', labelKey: 'type', type: 'text' },
    { key: 'breed', labelKey: 'breed', type: 'text' },
    { key: 'age', labelKey: 'age', type: 'text' },
    { key: 'vaccinated', labelKey: 'vaccinated', type: 'boolean', formatter: formatBoolean },
  ],
};

export function getCategoryAttributes(
  category: ListingCategoryId,
): readonly CategoryAttributeDefinition[] {
  return CATEGORY_ATTRIBUTES[category] ?? [];
}

export function formatAttributeValue(
  definition: CategoryAttributeDefinition,
  rawValue: AttributeValue,
  locale: string,
  booleanLabels?: { yes: string; no: string },
): string | null {
  if (rawValue === null || rawValue === undefined) {
    return null;
  }
  if (typeof rawValue === 'string' && rawValue.trim() === '') {
    return null;
  }
  if (definition.formatter) {
    return definition.formatter(rawValue, locale, booleanLabels);
  }
  if (definition.type === 'boolean' && typeof rawValue === 'boolean') {
    return formatBoolean(rawValue, locale, booleanLabels);
  }
  if (definition.unit && typeof rawValue === 'number') {
    return `${formatNumberIndian(rawValue, locale)} ${definition.unit}`;
  }
  return String(rawValue);
}
