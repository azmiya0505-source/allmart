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
  readonly required?: boolean;
  readonly unit?: string;
  readonly options?: readonly string[];
  readonly formatter?: AttributeFormatter;
}

const CONDITION_OPTIONS = ['New', 'Like new', 'Good', 'Fair'] as const;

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
 * Drives both the Listing Detail specs table and the Post an Item form.
 */
export const CATEGORY_ATTRIBUTES: Record<ListingCategoryId, readonly CategoryAttributeDefinition[]> = {
  mobiles: [
    { key: 'brand', labelKey: 'brand', type: 'text', required: true },
    { key: 'model', labelKey: 'model', type: 'text', required: true },
    { key: 'storage', labelKey: 'storage', type: 'text', required: true },
    { key: 'ram', labelKey: 'ram', type: 'text' },
    { key: 'color', labelKey: 'color', type: 'text' },
    { key: 'condition', labelKey: 'condition', type: 'enum', options: CONDITION_OPTIONS },
    { key: 'warrantyLeft', labelKey: 'warrantyLeft', type: 'text' },
    { key: 'accessories', labelKey: 'accessories', type: 'text' },
  ],
  'electronics-appliances': [
    { key: 'brand', labelKey: 'brand', type: 'text', required: true },
    { key: 'type', labelKey: 'type', type: 'text', required: true },
    { key: 'age', labelKey: 'age', type: 'text' },
    { key: 'condition', labelKey: 'condition', type: 'enum', options: CONDITION_OPTIONS },
    { key: 'warrantyLeft', labelKey: 'warrantyLeft', type: 'text' },
  ],
  'computers-laptops': [
    { key: 'brand', labelKey: 'brand', type: 'text', required: true },
    { key: 'processor', labelKey: 'processor', type: 'text' },
    { key: 'ram', labelKey: 'ram', type: 'text' },
    { key: 'storage', labelKey: 'storage', type: 'text' },
    { key: 'screenSize', labelKey: 'screenSize', type: 'text' },
    { key: 'condition', labelKey: 'condition', type: 'enum', options: CONDITION_OPTIONS },
  ],
  furniture: [
    { key: 'type', labelKey: 'type', type: 'text', required: true },
    { key: 'material', labelKey: 'material', type: 'text' },
    { key: 'dimensions', labelKey: 'dimensions', type: 'text' },
    { key: 'condition', labelKey: 'condition', type: 'enum', options: CONDITION_OPTIONS },
    { key: 'age', labelKey: 'age', type: 'text' },
  ],
  fashion: [
    { key: 'type', labelKey: 'type', type: 'text', required: true },
    { key: 'brand', labelKey: 'brand', type: 'text' },
    { key: 'size', labelKey: 'size', type: 'text', required: true },
    { key: 'gender', labelKey: 'gender', type: 'enum', options: ['Men', 'Women', 'Unisex', 'Kids'] },
    { key: 'condition', labelKey: 'condition', type: 'enum', options: CONDITION_OPTIONS },
  ],
  'books-sports-hobbies': [
    { key: 'type', labelKey: 'type', type: 'text', required: true },
    { key: 'authorBrand', labelKey: 'authorBrand', type: 'text' },
    { key: 'condition', labelKey: 'condition', type: 'enum', options: CONDITION_OPTIONS },
  ],
  'bikes-scooters': [
    { key: 'brand', labelKey: 'brand', type: 'text', required: true },
    { key: 'model', labelKey: 'model', type: 'text', required: true },
    { key: 'year', labelKey: 'year', type: 'number', required: true },
    { key: 'kmDriven', labelKey: 'kmDriven', type: 'number', required: true, unit: 'km', formatter: formatKmDriven },
    { key: 'fuel', labelKey: 'fuel', type: 'enum', required: true, options: ['Petrol', 'Electric', 'CNG'] },
    { key: 'owners', labelKey: 'owners', type: 'number', formatter: formatNumberIndian },
    { key: 'registrationState', labelKey: 'registrationState', type: 'text' },
  ],
  'cars-vehicles': [
    { key: 'brand', labelKey: 'brand', type: 'text', required: true },
    { key: 'model', labelKey: 'model', type: 'text', required: true },
    { key: 'year', labelKey: 'year', type: 'number', required: true },
    { key: 'kmDriven', labelKey: 'kmDriven', type: 'number', required: true, unit: 'km', formatter: formatKmDriven },
    {
      key: 'fuel',
      labelKey: 'fuel',
      type: 'enum',
      required: true,
      options: ['Petrol', 'Diesel', 'CNG', 'Electric', 'Hybrid'],
    },
    { key: 'transmission', labelKey: 'transmission', type: 'enum', required: true, options: ['Manual', 'Automatic'] },
    { key: 'owners', labelKey: 'owners', type: 'number', formatter: formatNumberIndian },
    { key: 'registrationState', labelKey: 'registrationState', type: 'text' },
    { key: 'insuranceValidTill', labelKey: 'insuranceValidTill', type: 'text' },
  ],
  properties: [
    { key: 'propertyType', labelKey: 'propertyType', type: 'enum', required: true, options: ['For Rent', 'For Sale'] },
    { key: 'bhk', labelKey: 'bhk', type: 'text', required: true },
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
    {
      key: 'jobType',
      labelKey: 'jobType',
      type: 'enum',
      required: true,
      options: ['Full-time', 'Part-time', 'Contract', 'Internship'],
    },
    { key: 'salaryRange', labelKey: 'salaryRange', type: 'text' },
    { key: 'experience', labelKey: 'experience', type: 'text' },
    { key: 'company', labelKey: 'company', type: 'text', required: true },
    { key: 'locationType', labelKey: 'locationType', type: 'enum', required: true, options: ['On-site', 'Hybrid', 'Remote'] },
  ],
  services: [
    { key: 'serviceType', labelKey: 'serviceType', type: 'text', required: true },
    {
      key: 'pricingUnit',
      labelKey: 'pricingUnit',
      type: 'enum',
      required: true,
      options: ['Per hour', 'Per day', 'Per visit', 'Fixed'],
    },
    { key: 'experience', labelKey: 'experience', type: 'text' },
    { key: 'serviceArea', labelKey: 'serviceArea', type: 'text' },
  ],
  'pets-supplies': [
    { key: 'type', labelKey: 'type', type: 'text', required: true },
    { key: 'breed', labelKey: 'breed', type: 'text' },
    { key: 'age', labelKey: 'age', type: 'text' },
    { key: 'vaccinated', labelKey: 'vaccinated', type: 'boolean', formatter: formatBoolean },
  ],
};

export const LISTING_CATEGORY_IDS = Object.keys(CATEGORY_ATTRIBUTES) as readonly ListingCategoryId[];

export function isValidListingCategory(value: string): value is ListingCategoryId {
  return Object.hasOwn(CATEGORY_ATTRIBUTES, value);
}

export function isCategoryPhotosOptional(category: ListingCategoryId): boolean {
  return category === 'jobs' || category === 'services';
}

export function hasConditionField(category: ListingCategoryId): boolean {
  return category !== 'jobs' && category !== 'services';
}

/**
 * Returns a primary sub-type enum attribute (e.g. `propertyType` for Properties,
 * `jobType` for Jobs, `pricingUnit` for Services) if the category defines one.
 */
export function getCategorySubTypeDefinition(
  category: ListingCategoryId,
): CategoryAttributeDefinition | null {
  const subTypeKeys = new Set(['propertyType', 'jobType', 'pricingUnit']);
  const defs = CATEGORY_ATTRIBUTES[category] ?? [];
  return defs.find((def) => subTypeKeys.has(def.key) && def.type === 'enum') ?? null;
}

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
