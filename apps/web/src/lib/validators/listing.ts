import {
  getCategoryAttributes,
  hasConditionField,
  isCategoryPhotosOptional,
  isValidListingCategory,
  type AttributeValue,
  type ListingCategoryId,
} from '../categories/attributes';
import type { ListingCondition, ListingPriceType, ListingPriceUnit } from '../listings/types';

export const LISTING_TITLE_MIN = 10;
export const LISTING_TITLE_MAX = 100;
export const LISTING_DESCRIPTION_MIN = 30;
export const LISTING_DESCRIPTION_MAX = 2000;
export const LISTING_MAX_IMAGES = 8;
export const LISTING_MAX_PRICE_RUPEES = 100_000_000;
export const INDIAN_PIN_REGEX = /^[1-9][0-9]{5}$/;

export type ContactPreference = 'chat_only' | 'chat_and_phone';

export interface ListingSubmissionInput {
  readonly category: string;
  readonly imageCount: number;
  readonly title: string;
  readonly description: string;
  readonly condition: ListingCondition | '';
  readonly priceType: ListingPriceType;
  readonly priceUnit: ListingPriceUnit;
  readonly priceRupees: string;
  readonly salaryMinRupees: string;
  readonly salaryMaxRupees: string;
  readonly depositRupees: string;
  readonly attributes: Readonly<Record<string, AttributeValue>>;
  readonly city: string;
  readonly locality: string;
  readonly pinCode: string;
  readonly contactPreference: ContactPreference;
  readonly policyAccepted: boolean;
}

export type ListingValidationErrorCode =
  | 'categoryInvalid'
  | 'photosRequired'
  | 'photosTooMany'
  | 'titleTooShort'
  | 'titleTooLong'
  | 'descriptionTooShort'
  | 'descriptionTooLong'
  | 'conditionRequired'
  | 'priceRequired'
  | 'priceInvalid'
  | 'priceTooHigh'
  | 'salaryRangeRequired'
  | 'salaryRangeOrder'
  | 'depositInvalid'
  | 'attributeRequired'
  | 'attributeInvalid'
  | 'cityRequired'
  | 'pinInvalid'
  | 'policyRequired';

export interface ListingValidationResult {
  readonly isValid: boolean;
  readonly fieldErrors: Readonly<Record<string, ListingValidationErrorCode>>;
  readonly sanitizedTitle: string;
  readonly sanitizedDescription: string;
  readonly sanitizedCity: string;
  readonly sanitizedLocality: string;
  readonly sanitizedAttributes: Readonly<Record<string, string | number | boolean>>;
}

/**
 * Strips ASCII control characters and normalizes whitespace.
 */
export function sanitizePlainText(raw: string, preserveNewlines = false): string {
  let cleaned = '';
  for (let i = 0; i < raw.length; i += 1) {
    const code = raw.charCodeAt(i);
    if (preserveNewlines && (code === 10 || code === 13)) {
      cleaned += code === 10 ? '\n' : '';
      continue;
    }
    if (code < 32 || code === 127) {
      cleaned += ' ';
      continue;
    }
    cleaned += raw[i] ?? '';
  }

  if (preserveNewlines) {
    return cleaned
      .split('\n')
      .map((line) => line.replace(/[ \t]+/g, ' ').trim())
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  return cleaned.replace(/\s+/g, ' ').trim();
}

/**
 * Whitelists and validates category-specific attributes against `CATEGORY_ATTRIBUTES`.
 * Unknown keys are silently dropped; invalid enum options or types are flagged.
 */
export function whitelistCategoryAttributes(
  category: ListingCategoryId,
  rawAttributes: Readonly<Record<string, AttributeValue>>,
): {
  readonly sanitized: Record<string, string | number | boolean>;
  readonly errors: Record<string, ListingValidationErrorCode>;
} {
  const definitions = getCategoryAttributes(category);
  const sanitized: Record<string, string | number | boolean> = {};
  const errors: Record<string, ListingValidationErrorCode> = {};

  for (const def of definitions) {
    const raw = rawAttributes[def.key];
    const isEmpty =
      raw === null ||
      raw === undefined ||
      (typeof raw === 'string' && sanitizePlainText(raw) === '');

    if (isEmpty) {
      if (def.required) {
        errors[`attr.${def.key}`] = 'attributeRequired';
      }
      continue;
    }

    if (def.type === 'boolean') {
      if (typeof raw === 'boolean') {
        sanitized[def.key] = raw;
      } else if (raw === 'true' || raw === 'false') {
        sanitized[def.key] = raw === 'true';
      } else {
        errors[`attr.${def.key}`] = 'attributeInvalid';
      }
      continue;
    }

    if (def.type === 'number') {
      const numeric = typeof raw === 'number' ? raw : Number(String(raw).trim());
      if (!Number.isFinite(numeric) || numeric < 0) {
        errors[`attr.${def.key}`] = 'attributeInvalid';
      } else {
        sanitized[def.key] = numeric;
      }
      continue;
    }

    const text = sanitizePlainText(String(raw));
    if (text.length > 120) {
      errors[`attr.${def.key}`] = 'attributeInvalid';
      continue;
    }
    if (def.type === 'enum' && def.options && def.options.length > 0) {
      if (!def.options.includes(text)) {
        errors[`attr.${def.key}`] = 'attributeInvalid';
        continue;
      }
    }
    sanitized[def.key] = text;
  }

  return { sanitized, errors };
}

/**
 * Soft safety check: detects Indian mobile numbers, email addresses, or "whatsapp"/"call me"
 * in title/description so we can show a non-blocking safety reminder.
 */
export function detectContactInfoWarning(text: string): boolean {
  if (!text) return false;
  const hasPhone = /(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}/.test(text);
  const hasEmail = /[^\s@]+@[^\s@]+\.[^\s@]{2,}/.test(text);
  const hasKeywords = /\b(whatsapp|what's\s*app|call\s*me|dm\s*on)\b/i.test(text);
  return hasPhone || hasEmail || hasKeywords;
}

/**
 * Shared validator used by both the client SellForm and the `createListing` server-side adapter.
 */
export function validateListingInput(input: ListingSubmissionInput): ListingValidationResult {
  const fieldErrors: Record<string, ListingValidationErrorCode> = {};

  const sanitizedTitle = sanitizePlainText(input.title, false);
  const sanitizedDescription = sanitizePlainText(input.description, true);
  const sanitizedCity = sanitizePlainText(input.city, false);
  const sanitizedLocality = sanitizePlainText(input.locality, false);

  if (!isValidListingCategory(input.category)) {
    fieldErrors.category = 'categoryInvalid';
    return {
      isValid: false,
      fieldErrors,
      sanitizedTitle,
      sanitizedDescription,
      sanitizedCity,
      sanitizedLocality,
      sanitizedAttributes: {},
    };
  }

  const category = input.category;

  // Photos
  if (!isCategoryPhotosOptional(category) && input.imageCount < 1) {
    fieldErrors.photos = 'photosRequired';
  } else if (input.imageCount > LISTING_MAX_IMAGES) {
    fieldErrors.photos = 'photosTooMany';
  }

  // Title & description
  if (sanitizedTitle.length < LISTING_TITLE_MIN) {
    fieldErrors.title = 'titleTooShort';
  } else if (sanitizedTitle.length > LISTING_TITLE_MAX) {
    fieldErrors.title = 'titleTooLong';
  }

  if (sanitizedDescription.length < LISTING_DESCRIPTION_MIN) {
    fieldErrors.description = 'descriptionTooShort';
  } else if (sanitizedDescription.length > LISTING_DESCRIPTION_MAX) {
    fieldErrors.description = 'descriptionTooLong';
  }

  // Condition
  if (hasConditionField(category) && input.condition === '') {
    fieldErrors.condition = 'conditionRequired';
  }

  // Price validation (category-aware)
  if (category === 'jobs') {
    const minStr = input.salaryMinRupees.trim();
    const maxStr = input.salaryMaxRupees.trim();
    if (minStr === '' || maxStr === '') {
      fieldErrors.salaryRange = 'salaryRangeRequired';
    } else {
      const minVal = Number(minStr);
      const maxVal = Number(maxStr);
      if (
        !Number.isFinite(minVal) ||
        !Number.isFinite(maxVal) ||
        minVal <= 0 ||
        maxVal > LISTING_MAX_PRICE_RUPEES
      ) {
        fieldErrors.salaryRange = 'priceInvalid';
      } else if (minVal > maxVal) {
        fieldErrors.salaryRange = 'salaryRangeOrder';
      }
    }
  } else if (input.priceType !== 'free') {
    const trimmedPrice = input.priceRupees.trim();
    if (trimmedPrice === '') {
      fieldErrors.price = 'priceRequired';
    } else {
      const parsedPrice = Number(trimmedPrice);
      if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
        fieldErrors.price = 'priceInvalid';
      } else if (parsedPrice > LISTING_MAX_PRICE_RUPEES) {
        fieldErrors.price = 'priceTooHigh';
      }
    }
  }

  // Optional deposit validation for rental properties
  if (category === 'properties' && input.depositRupees.trim() !== '') {
    const parsedDeposit = Number(input.depositRupees.trim());
    if (!Number.isFinite(parsedDeposit) || parsedDeposit < 0 || parsedDeposit > LISTING_MAX_PRICE_RUPEES) {
      fieldErrors['attr.deposit'] = 'depositInvalid';
    }
  }

  // Category attributes whitelist
  const { sanitized: sanitizedAttributes, errors: attrErrors } = whitelistCategoryAttributes(
    category,
    input.attributes,
  );
  Object.assign(fieldErrors, attrErrors);

  // Location
  if (sanitizedCity.length < 2) {
    fieldErrors.city = 'cityRequired';
  }
  const normalizedPin = input.pinCode.trim();
  if (!INDIAN_PIN_REGEX.test(normalizedPin)) {
    fieldErrors.pinCode = 'pinInvalid';
  }

  // Policy confirmation
  if (!input.policyAccepted) {
    fieldErrors.policyAccepted = 'policyRequired';
  }

  return {
    isValid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
    sanitizedTitle,
    sanitizedDescription,
    sanitizedCity,
    sanitizedLocality,
    sanitizedAttributes,
  };
}

export type MyListingsTab = 'all' | 'active' | 'pending' | 'sold' | 'expired' | 'draft';
export type MyListingsSort = 'newest' | 'oldest' | 'price_asc' | 'price_desc';

export interface MyListingsQuery {
  readonly tab: MyListingsTab;
  readonly q: string;
  readonly sort: MyListingsSort;
  readonly page: number;
}

const VALID_TABS = new Set<MyListingsTab>([
  'all',
  'active',
  'pending',
  'sold',
  'expired',
  'draft',
]);

const VALID_SORTS = new Set<MyListingsSort>([
  'newest',
  'oldest',
  'price_asc',
  'price_desc',
]);

/**
 * Validates and normalizes `/account/listings` query parameters.
 */
export function validateMyListingsQuery(raw: {
  tab?: string | null | undefined;
  q?: string | null | undefined;
  sort?: string | null | undefined;
  page?: string | number | null | undefined;
}): MyListingsQuery {
  const tabCandidate = typeof raw.tab === 'string' ? raw.tab.trim().toLowerCase() : 'all';
  const tab: MyListingsTab = VALID_TABS.has(tabCandidate as MyListingsTab)
    ? (tabCandidate as MyListingsTab)
    : 'all';

  const sortCandidate = typeof raw.sort === 'string' ? raw.sort.trim().toLowerCase() : 'newest';
  const sort: MyListingsSort = VALID_SORTS.has(sortCandidate as MyListingsSort)
    ? (sortCandidate as MyListingsSort)
    : 'newest';

  const q = sanitizePlainText(typeof raw.q === 'string' ? raw.q : '', false).slice(0, 80);

  const parsedPage =
    typeof raw.page === 'number'
      ? raw.page
      : typeof raw.page === 'string'
        ? Number.parseInt(raw.page, 10)
        : 1;
  const page = Number.isFinite(parsedPage) && parsedPage >= 1 ? Math.floor(parsedPage) : 1;

  return { tab, q, sort, page };
}
