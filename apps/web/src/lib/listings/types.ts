import type { CategoryMessageKey } from '../mock-header-data';

/**
 * Classifieds listing data types aligned with docs/API-classifieds.md.
 * Money is always integer paise; timestamps are ISO 8601 UTC strings.
 */
export type ListingStatus = 'active' | 'sold' | 'expired' | 'paused';
export type ListingCondition = 'new' | 'like_new' | 'good' | 'fair';

export interface ListingSummary {
  readonly id: string;
  readonly title: string;
  readonly pricePaise: number;
  readonly category: Exclude<CategoryMessageKey, 'all'>;
  readonly condition: ListingCondition;
  readonly status: ListingStatus;
  readonly state: string;
  readonly city: string;
  readonly locality: string;
  readonly pinCode: string;
  readonly imageUrl: string;
  readonly imageAlt: string;
  readonly createdAt: string;
  readonly isFeatured: boolean;
  readonly isFavourited: boolean;
}

/**
 * Standard error shape matching docs/API-classifieds.md Section 1.
 */
export interface ApiErrorPayload {
  readonly code: string;
  readonly message: string;
  readonly requestId?: string;
}

export interface ListingsResult {
  readonly items: readonly ListingSummary[];
  readonly page: number;
  readonly pageSize: number;
  readonly total: number;
  readonly totalPages: number;
}
