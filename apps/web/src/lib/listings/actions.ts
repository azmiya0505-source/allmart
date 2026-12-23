'use server';

import {
  createListing,
  type CreateListingPayload,
  type CreateListingResult,
} from './listing-store';

/**
 * Server Action bridge so client `SellForm` persists mock listings into the same
 * Node.js process store read by `/item/[id]` Server Components.
 * TODO: Replace with authenticated `POST /api/v1/me/listings` + submit call.
 */
export async function submitListingAction(
  payload: CreateListingPayload,
): Promise<CreateListingResult> {
  return createListing(payload);
}
