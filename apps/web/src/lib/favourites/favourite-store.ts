import { getListingById, isValidListingId } from '../listings/listing-store';
import type { ListingSummary } from '../listings/types';
import type { FavouriteItem, FavouriteListResult, FavouriteMutationResult } from './types';

const globalFavouriteStore = globalThis as typeof globalThis & {
  __allmartFavouritesByUser?: Map<string, Map<string, string>>;
};

/**
 * In-memory favourites map: userId -> (listingId -> savedAt ISO string).
 * TODO: Replace with MongoDB `favourites` collection with unique compound index `{ userId: 1, listingId: 1 }`.
 */
function getUserFavouritesMap(userId: string): Map<string, string> {
  if (!globalFavouriteStore.__allmartFavouritesByUser) {
    globalFavouriteStore.__allmartFavouritesByUser = new Map();
  }
  let userMap = globalFavouriteStore.__allmartFavouritesByUser.get(userId);
  if (!userMap) {
    userMap = new Map();
    globalFavouriteStore.__allmartFavouritesByUser.set(userId, userMap);
  }
  return userMap;
}

function toListingSummary(detail: Awaited<ReturnType<typeof getListingById>>): ListingSummary | null {
  if (!detail) return null;
  const {
    id,
    title,
    category,
    pricePaise,
    condition,
    city,
    state,
    locality,
    pinCode,
    imageUrl,
    imageAlt,
    isFeatured,
    status,
    createdAt,
  } = detail;
  return {
    id,
    title,
    category,
    pricePaise,
    condition,
    city,
    state,
    locality,
    pinCode,
    imageUrl,
    imageAlt,
    isFeatured,
    isFavourited: true,
    status,
    createdAt,
  };
}

/**
 * Lists all saved listings for `userId`, ordered by most recently saved first.
 * Keeps sold, inactive, expired, and archived listings so users can see status and remove them.
 * TODO: Query MongoDB `favourites` joined with `listings` via `$lookup`.
 */
export async function listFavourites(userId: string): Promise<FavouriteListResult> {
  const userMap = getUserFavouritesMap(userId);
  const entries = Array.from(userMap.entries()).sort(
    (a, b) => new Date(b[1]).getTime() - new Date(a[1]).getTime(),
  );

  const items: FavouriteItem[] = [];
  for (const [listingId, savedAt] of entries) {
    const detail = await getListingById(listingId);
    const summary = toListingSummary(detail);
    if (summary) {
      items.push({
        listing: summary,
        savedAt,
        status: summary.status,
      });
    }
  }

  const ids = items.map((item) => item.listing.id);
  return {
    items,
    ids,
    count: items.length,
  };
}

/**
 * Returns whether `listingId` is saved by `userId`.
 */
export async function isFavourite(userId: string, listingId: string): Promise<boolean> {
  if (!isValidListingId(listingId)) return false;
  return getUserFavouritesMap(userId).has(listingId.trim());
}

/**
 * Returns the count of saved listings for `userId`.
 */
export async function countFavourites(userId: string): Promise<number> {
  const result = await listFavourites(userId);
  return result.count;
}

/**
 * Returns all saved listing IDs for `userId`.
 */
export async function getFavouriteIds(userId: string): Promise<readonly string[]> {
  const userMap = getUserFavouritesMap(userId);
  return Array.from(userMap.keys());
}

/**
 * Adds a listing to `userId`'s favourites.
 * Validates the listing exists and is idempotent on repeated calls.
 * TODO: Replace with MongoDB `updateOne({ userId, listingId }, { $setOnInsert: { createdAt } }, { upsert: true })`.
 */
export async function addFavourite(
  userId: string,
  listingId: string,
): Promise<FavouriteMutationResult> {
  if (!isValidListingId(listingId)) {
    return {
      ok: false,
      code: 'INVALID_ID',
      message: 'Invalid listing ID.',
    };
  }

  const normalizedId = listingId.trim();
  const listing = await getListingById(normalizedId);
  if (!listing) {
    return {
      ok: false,
      code: 'NOT_FOUND',
      message: 'Listing not found.',
    };
  }

  const userMap = getUserFavouritesMap(userId);
  if (!userMap.has(normalizedId)) {
    userMap.set(normalizedId, new Date().toISOString());
  }

  const count = await countFavourites(userId);
  return {
    ok: true,
    listingId: normalizedId,
    isFavourited: true,
    count,
  };
}

/**
 * Removes a listing from `userId`'s favourites.
 * Idempotent when the listing is not currently saved.
 * TODO: Replace with MongoDB `deleteOne({ userId, listingId })`.
 */
export async function removeFavourite(
  userId: string,
  listingId: string,
): Promise<FavouriteMutationResult> {
  if (!isValidListingId(listingId)) {
    return {
      ok: false,
      code: 'INVALID_ID',
      message: 'Invalid listing ID.',
    };
  }

  const normalizedId = listingId.trim();
  const userMap = getUserFavouritesMap(userId);
  userMap.delete(normalizedId);

  const count = await countFavourites(userId);
  return {
    ok: true,
    listingId: normalizedId,
    isFavourited: false,
    count,
  };
}

/**
 * Clears all in-memory favourites for unit test isolation.
 */
export function resetFavouritesForTests(): void {
  globalFavouriteStore.__allmartFavouritesByUser?.clear();
}
