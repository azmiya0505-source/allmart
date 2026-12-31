import type { AttributeValue, ListingCategoryId } from '../categories/attributes';

/**
 * Classifieds listing data types aligned with docs/API-classifieds.md and docs/DATABASE-classifieds.md.
 * Money is always integer paise; timestamps are ISO 8601 UTC strings.
 */
export type ListingStatus =
  | 'draft'
  | 'pending_review'
  | 'active'
  | 'sold'
  | 'expired'
  | 'paused'
  | 'archived';
export type ListingCondition = 'new' | 'like_new' | 'good' | 'fair';
export type ListingPriceType = 'fixed' | 'negotiable' | 'free' | 'on_request';
export type ListingPriceUnit = 'total' | 'month' | 'hour' | 'day';

export interface ListingSummary {
  readonly id: string;
  readonly title: string;
  readonly pricePaise: number;
  readonly category: ListingCategoryId;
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
  readonly viewCount?: number;
  readonly favouriteCount?: number;
}

export interface ListingImage {
  readonly id: string;
  readonly url: string;
  readonly alt: string;
  readonly width: number;
  readonly height: number;
}

/**
 * Public seller summary. Never contains phone or email in public HTML.
 */
export interface SellerSummary {
  readonly id: string;
  readonly name: string;
  readonly initials: string;
  readonly memberSince: string;
  readonly responseTimeMinutes: number;
  readonly activeListingsCount: number;
  readonly isVerified: boolean;
}

export interface ListingDetail extends ListingSummary {
  readonly description: string;
  readonly priceType: ListingPriceType;
  readonly priceUnit: ListingPriceUnit;
  readonly salaryRangeLabel?: string;
  readonly images: readonly ListingImage[];
  readonly attributes: Readonly<Record<string, AttributeValue>>;
  readonly seller: SellerSummary;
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
