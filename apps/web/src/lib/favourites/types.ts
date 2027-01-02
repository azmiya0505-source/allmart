import type { ListingStatus, ListingSummary } from '../listings/types';

export interface FavouriteItem {
  readonly listing: ListingSummary;
  readonly savedAt: string;
  readonly status: ListingStatus;
}

export interface FavouriteListResult {
  readonly items: readonly FavouriteItem[];
  readonly ids: readonly string[];
  readonly count: number;
}

export type FavouriteMutationResult =
  | {
      readonly ok: true;
      readonly listingId: string;
      readonly isFavourited: boolean;
      readonly count: number;
    }
  | {
      readonly ok: false;
      readonly code: 'INVALID_ID' | 'NOT_FOUND';
      readonly message: string;
    };
