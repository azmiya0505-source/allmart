import { MOCK_LISTINGS } from './mock-listings';
import type { ListingCategoryId } from '../categories/attributes';
import type { ListingDetail, ListingSummary } from './types';

const LISTING_ID_PATTERN = /^(lst-\d{4,}|[a-f0-9]{24}|[a-z0-9][a-z0-9-]{2,80})$/i;

/**
 * Validates that a listing `[id]` route param matches an expected safe identifier shape
 * (existing `lst-xxxx` mock pattern, 24-char MongoDB ObjectId, or kebab-case slug).
 */
export function isValidListingId(id: string): boolean {
  if (!id || typeof id !== 'string') {
    return false;
  }
  return LISTING_ID_PATTERN.test(id.trim());
}

/**
 * Fetches a single listing by ID.
 * TODO: Swap mock lookup for MongoDB `listings` collection query via API client (`GET /api/v1/listings/:id`).
 */
export async function getListingById(id: string): Promise<ListingDetail | null> {
  if (!isValidListingId(id)) {
    return null;
  }
  const normalized = id.trim();
  const found = MOCK_LISTINGS.find((item) => item.id === normalized);
  return found ?? null;
}

/**
 * Fetches up to 4 similar active listings from the same category, excluding the current listing.
 * TODO: Swap mock filter for `GET /api/v1/listings/:id/similar`.
 */
export async function getSimilarListings(
  categoryId: ListingCategoryId,
  excludeId: string,
  limit = 4,
): Promise<readonly ListingSummary[]> {
  const sameCategory = MOCK_LISTINGS.filter(
    (item) => item.status === 'active' && item.category === categoryId && item.id !== excludeId,
  );

  if (sameCategory.length >= limit) {
    return sameCategory.slice(0, limit);
  }

  // Pad with other active listings if the mock category has fewer than 4 items
  const fallback = MOCK_LISTINGS.filter(
    (item) =>
      item.status === 'active' &&
      item.id !== excludeId &&
      !sameCategory.some((matched) => matched.id === item.id),
  );

  return [...sameCategory, ...fallback].slice(0, limit);
}
