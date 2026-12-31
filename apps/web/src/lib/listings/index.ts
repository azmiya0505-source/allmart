import { MOCK_FEATURED_LISTINGS } from './mock-listings';
import type { ApiErrorPayload, ListingSummary } from './types';

export type {
  ApiErrorPayload,
  ListingCondition,
  ListingDetail,
  ListingImage,
  ListingPriceType,
  ListingPriceUnit,
  ListingsResult,
  ListingStatus,
  ListingSummary,
  SellerSummary,
} from './types';
export { MOCK_FEATURED_LISTINGS, MOCK_LISTINGS } from './mock-listings';
export {
  checkDailyPostLimit,
  clearDraft,
  createListing,
  DAILY_POST_LIMIT,
  getAccountListings,
  getListingById,
  getSimilarListings,
  isDuplicateRecentListing,
  isValidListingId,
  loadDraft,
  markListingAsSold,
  MY_LISTINGS_PAGE_SIZE,
  renewListing,
  resetListingOverridesForTests,
  saveDraft,
  softDeleteListing,
  type CreateListingPayload,
  type CreateListingResult,
  type ListingMutationResult,
  type MyListingsCounts,
  type MyListingsResult,
  type SellDraftPayload,
} from './listing-store';

export interface GetFeaturedListingsOptions {
  readonly limit?: number;
}

export class ListingsLoadError extends Error {
  readonly payload: ApiErrorPayload;

  constructor(payload: ApiErrorPayload) {
    super(payload.message);
    this.name = 'ListingsLoadError';
    this.payload = payload;
  }
}

/**
 * Typed data-layer function to fetch featured/fresh recommendations for a city.
 * TODO: Swap mock implementation for GET /api/v1/listings?city=<city>&pageSize=8 once the API ships.
 */
export async function getFeaturedListings(
  city: string,
  options: GetFeaturedListingsOptions = {},
): Promise<readonly ListingSummary[]> {
  const limit = options.limit ?? 8;
  const normalizedCity = city.trim().toLowerCase();

  // Only return active listings (non-active listings never appear in public discovery per API-classifieds.md).
  const activeListings = MOCK_FEATURED_LISTINGS.filter((item) => item.status === 'active');

  if (normalizedCity === '' || normalizedCity === 'all-india' || normalizedCity === 'all india') {
    return activeListings.slice(0, limit);
  }

  const cityMatches = activeListings.filter(
    (item) => item.city.toLowerCase() === normalizedCity,
  );

  // If the selected preset city has no dedicated mock items yet, fall back with locality preserved
  // so local demos still render 8 cards; real API will return exact city/radius matches.
  if (cityMatches.length === 0) {
    return activeListings.slice(0, limit).map((item) => ({
      ...item,
      city,
    }));
  }

  return cityMatches.slice(0, limit);
}
