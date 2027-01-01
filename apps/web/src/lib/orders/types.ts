export type DealStatus =
  | 'pending'
  | 'countered'
  | 'accepted'
  | 'declined'
  | 'withdrawn'
  | 'cancelled'
  | 'expired'
  | 'completed';

export type DealTab = 'buying' | 'selling';

export type DealStatusFilter = 'all' | 'pending' | 'accepted' | 'completed' | 'closed';

export type DealAction = 'withdraw' | 'accept' | 'decline' | 'counter' | 'cancel' | 'complete';

export type DealRole = 'buyer' | 'seller';

export type DealListingAvailability = 'active' | 'sold' | 'removed' | 'expired';

export interface DealTimelineEntry {
  readonly id: string;
  readonly status: DealStatus;
  readonly actorFirstName: string;
  readonly amountPaise?: number;
  readonly note?: string;
  readonly createdAt: string;
}

/**
 * Classifieds deal (offer-based order) aligned with PRD FR-085 to FR-087.
 * Never stores or exposes phone numbers or email addresses.
 */
export interface DealRecord {
  readonly id: string;
  readonly listingId: string;
  readonly listingTitle: string;
  readonly listingImageUrl: string;
  readonly listingImageAlt: string;
  readonly listingStatus: DealListingAvailability;
  readonly askingPricePaise: number;
  readonly offeredPricePaise: number;
  readonly counterPricePaise?: number;
  readonly city: string;
  readonly buyerId: string;
  readonly buyerFirstName: string;
  readonly sellerId: string;
  readonly sellerFirstName: string;
  readonly status: DealStatus;
  readonly buyerConfirmedComplete: boolean;
  readonly sellerConfirmedComplete: boolean;
  readonly note?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly timeline: readonly DealTimelineEntry[];
}

export interface DealTabCounts {
  readonly buying: number;
  readonly selling: number;
}
