'use client';

import { ListingCard as HomeListingCard, type ListingCardProps } from '../home/listing-card';

export type { ListingCardProps };

/**
 * Reusable listing card exported from `components/listing/` for Similar Items,
 * Search results, and Category pages without duplicating card markup.
 */
export function ListingCard(props: ListingCardProps) {
  return <HomeListingCard {...props} />;
}
