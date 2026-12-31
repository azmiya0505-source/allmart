import { MOCK_LISTINGS } from './mock-listings';
import type { ListingCategoryId } from '../categories/attributes';
import type { UploadedImageDescriptor } from '../uploads/image-uploader';
import {
  validateListingInput,
  type ListingSubmissionInput,
  type ListingValidationErrorCode,
  type MyListingsQuery,
  type MyListingsTab,
} from '../validators/listing';
import type { ListingDetail, ListingStatus, ListingSummary, SellerSummary } from './types';

const LISTING_ID_PATTERN = /^(lst-\d{4,}|[a-f0-9]{24}|[a-z0-9][a-z0-9-]{2,80})$/i;
const SELL_DRAFT_STORAGE_KEY = 'allmart_sell_draft_v1';
export const DAILY_POST_LIMIT = 10;
export const MY_LISTINGS_PAGE_SIZE = 12;

export interface MyListingsCounts {
  readonly all: number;
  readonly active: number;
  readonly pending: number;
  readonly sold: number;
  readonly expired: number;
  readonly draft: number;
}

export interface MyListingsResult {
  readonly items: readonly ListingSummary[];
  readonly counts: MyListingsCounts;
  readonly page: number;
  readonly pageSize: number;
  readonly total: number;
  readonly totalPages: number;
}

export type ListingMutationResult =
  | { readonly ok: true; readonly listing: ListingDetail }
  | {
      readonly ok: false;
      readonly code: 'NOT_FOUND' | 'INVALID_TRANSITION';
      readonly message: string;
    };

export interface SellDraftPayload {
  readonly category: ListingCategoryId | '';
  readonly title: string;
  readonly description: string;
  readonly condition: ListingSubmissionInput['condition'];
  readonly priceType: ListingSubmissionInput['priceType'];
  readonly priceUnit: ListingSubmissionInput['priceUnit'];
  readonly priceRupees: string;
  readonly salaryMinRupees: string;
  readonly salaryMaxRupees: string;
  readonly depositRupees: string;
  readonly attributes: Readonly<Record<string, string | number | boolean | null | undefined>>;
  readonly city: string;
  readonly locality: string;
  readonly pinCode: string;
  readonly contactPreference: ListingSubmissionInput['contactPreference'];
  readonly savedAt: string;
}

export interface CreateListingPayload {
  readonly input: ListingSubmissionInput;
  readonly images: readonly UploadedImageDescriptor[];
  readonly seller: SellerSummary;
  readonly stateName?: string;
}

export type CreateListingResult =
  | { readonly ok: true; readonly listing: ListingDetail }
  | {
      readonly ok: false;
      readonly code: 'VALIDATION_FAILED' | 'RATE_LIMITED';
      readonly fieldErrors?: Readonly<Record<string, ListingValidationErrorCode>>;
    };

const globalStore = globalThis as typeof globalThis & {
  __allmartCreatedListings?: ListingDetail[];
  __allmartListingOverrides?: Map<string, ListingDetail>;
};

function getCreatedListings(): ListingDetail[] {
  if (!globalStore.__allmartCreatedListings) {
    globalStore.__allmartCreatedListings = [];
  }
  return globalStore.__allmartCreatedListings;
}

function getListingOverrides(): Map<string, ListingDetail> {
  if (!globalStore.__allmartListingOverrides) {
    globalStore.__allmartListingOverrides = new Map<string, ListingDetail>();
  }
  return globalStore.__allmartListingOverrides;
}

function getAllListings(): readonly ListingDetail[] {
  const overrides = getListingOverrides();
  const merged = [...getCreatedListings(), ...MOCK_LISTINGS].map(
    (item) => overrides.get(item.id) ?? item,
  );
  return merged;
}

/**
 * Validates that a listing `[id]` route param matches an expected safe identifier shape.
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
  const found = getAllListings().find((item) => item.id === normalized);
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
  const all = getAllListings();
  const sameCategory = all.filter(
    (item) => item.status === 'active' && item.category === categoryId && item.id !== excludeId,
  );

  if (sameCategory.length >= limit) {
    return sameCategory.slice(0, limit);
  }

  const fallback = all.filter(
    (item) =>
      item.status === 'active' &&
      item.id !== excludeId &&
      !sameCategory.some((matched) => matched.id === item.id),
  );

  return [...sameCategory, ...fallback].slice(0, limit);
}

/**
 * Mock daily post limit check.
 * TODO: Replace with Redis rate limiter (`rl:{userId}:listing_submit`, 10/day per API-classifieds.md).
 */
export function checkDailyPostLimit(sellerId: string): {
  readonly allowed: boolean;
  readonly remaining: number;
} {
  const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
  const recentCount = getCreatedListings().filter(
    (item) => item.seller.id === sellerId && new Date(item.createdAt).getTime() >= dayAgo,
  ).length;
  return {
    allowed: recentCount < DAILY_POST_LIMIT,
    remaining: Math.max(0, DAILY_POST_LIMIT - recentCount),
  };
}

/**
 * Mock duplicate-post guard: checks if the same seller posted the same title + category within 24h.
 */
export function isDuplicateRecentListing(
  sellerId: string,
  category: string,
  title: string,
): boolean {
  const normalizedTitle = title.trim().toLowerCase();
  if (!normalizedTitle || !category) return false;
  const dayAgo = Date.now() - 24 * 60 * 60 * 1000;

  return getAllListings().some(
    (item) =>
      item.seller.id === sellerId &&
      item.category === category &&
      item.title.trim().toLowerCase() === normalizedTitle &&
      new Date(item.createdAt).getTime() >= dayAgo,
  );
}

/**
 * Re-validates all untrusted fields on the server boundary and creates a mock listing.
 * TODO: Replace with MongoDB `listings` insert + Cloudinary signed upload verification.
 */
export async function createListing(payload: CreateListingPayload): Promise<CreateListingResult> {
  const rateCheck = checkDailyPostLimit(payload.seller.id);
  if (!rateCheck.allowed) {
    return { ok: false, code: 'RATE_LIMITED' };
  }

  const validation = validateListingInput({
    ...payload.input,
    imageCount: payload.images.length,
  });

  if (!validation.isValid) {
    return {
      ok: false,
      code: 'VALIDATION_FAILED',
      fieldErrors: validation.fieldErrors,
    };
  }

  const category = payload.input.category as ListingCategoryId;
  const createdListings = getCreatedListings();
  const nextNumber = 1025 + createdListings.length;
  const newId = `lst-${nextNumber}`;

  const priceRupees =
    category === 'jobs'
      ? Number(payload.input.salaryMinRupees || 0)
      : payload.input.priceType === 'free'
        ? 0
        : Number(payload.input.priceRupees || 0);
  const pricePaise = Math.round(priceRupees * 100);

  const salaryRangeLabel =
    category === 'jobs'
      ? `₹${new Intl.NumberFormat('en-IN').format(Number(payload.input.salaryMinRupees))} – ₹${new Intl.NumberFormat('en-IN').format(Number(payload.input.salaryMaxRupees))} / month`
      : undefined;

  const images = payload.images.map((img, idx) => ({
    id: img.id || `${newId}-img-${idx + 1}`,
    url: img.url,
    alt: `${validation.sanitizedTitle} — photo ${idx + 1}`,
    width: img.width,
    height: img.height,
  }));

  const newListing: ListingDetail = {
    id: newId,
    title: validation.sanitizedTitle,
    pricePaise,
    priceType: category === 'jobs' ? 'fixed' : payload.input.priceType,
    priceUnit:
      category === 'jobs'
        ? 'month'
        : category === 'properties' && validation.sanitizedAttributes.propertyType === 'For Rent'
          ? 'month'
          : payload.input.priceUnit,
    ...(salaryRangeLabel ? { salaryRangeLabel } : {}),
    category,
    condition: payload.input.condition || 'good',
    status: 'active',
    state: payload.stateName ?? 'India',
    city: validation.sanitizedCity,
    locality: validation.sanitizedLocality || validation.sanitizedCity,
    pinCode: payload.input.pinCode.trim(),
    imageUrl: images[0]?.url ?? '',
    imageAlt: images[0]?.alt ?? validation.sanitizedTitle,
    images,
    createdAt: new Date().toISOString(),
    isFeatured: false,
    isFavourited: false,
    description: validation.sanitizedDescription,
    attributes: validation.sanitizedAttributes,
    seller: payload.seller,
  };

  createdListings.unshift(newListing);
  return { ok: true, listing: newListing };
}

/**
 * Saves non-sensitive text draft fields (never photos or phone numbers) to sessionStorage.
 * TODO: Sync drafts with `listings` collection (`status: 'draft'`) when backend ships.
 */
export function saveDraft(draft: Omit<SellDraftPayload, 'savedAt'>): boolean {
  try {
    const payload: SellDraftPayload = {
      ...draft,
      savedAt: new Date().toISOString(),
    };
    window.sessionStorage.setItem(SELL_DRAFT_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function loadDraft(): SellDraftPayload | null {
  try {
    const raw = window.sessionStorage.getItem(SELL_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SellDraftPayload;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearDraft(): void {
  try {
    window.sessionStorage.removeItem(SELL_DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage failures
  }
}

function matchesTab(status: ListingStatus, tab: MyListingsTab): boolean {
  switch (tab) {
    case 'all':
      return status !== 'archived';
    case 'active':
      return status === 'active';
    case 'pending':
      return status === 'pending_review';
    case 'sold':
      return status === 'sold';
    case 'expired':
      return status === 'expired';
    case 'draft':
      return status === 'draft';
  }
}

/**
 * Queries listings owned by `ownerId` with tab counts, title search, sorting, and 12-per-page pagination.
 * TODO: Replace with MongoDB `listings` aggregation/query scoped by `{ sellerId: ownerId, status: { $ne: 'archived' } }`.
 */
export async function getAccountListings(
  ownerId: string,
  query: MyListingsQuery,
): Promise<MyListingsResult> {
  const owned = getAllListings().filter(
    (item) => item.seller.id === ownerId && item.status !== 'archived',
  );

  const counts: MyListingsCounts = {
    all: owned.length,
    active: owned.filter((i) => i.status === 'active').length,
    pending: owned.filter((i) => i.status === 'pending_review').length,
    sold: owned.filter((i) => i.status === 'sold').length,
    expired: owned.filter((i) => i.status === 'expired').length,
    draft: owned.filter((i) => i.status === 'draft').length,
  };

  const normalizedQ = query.q.trim().toLowerCase();
  const filtered = owned.filter((item) => {
    if (!matchesTab(item.status, query.tab)) {
      return false;
    }
    if (normalizedQ !== '' && !item.title.toLowerCase().includes(normalizedQ)) {
      return false;
    }
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    switch (query.sort) {
      case 'oldest':
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      case 'price_asc':
        return a.pricePaise - b.pricePaise;
      case 'price_desc':
        return b.pricePaise - a.pricePaise;
      case 'newest':
      default:
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    }
  });

  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / MY_LISTINGS_PAGE_SIZE));
  const safePage = Math.min(Math.max(1, query.page), totalPages);
  const start = (safePage - 1) * MY_LISTINGS_PAGE_SIZE;
  const items = sorted.slice(start, start + MY_LISTINGS_PAGE_SIZE);

  return {
    items,
    counts,
    page: safePage,
    pageSize: MY_LISTINGS_PAGE_SIZE,
    total,
    totalPages,
  };
}

/**
 * Transitions an active or paused listing owned by `ownerId` to `sold`.
 * Returns 404 NOT_FOUND for another user's listing, 409 INVALID_TRANSITION otherwise.
 */
export async function markListingAsSold(
  ownerId: string,
  listingId: string,
): Promise<ListingMutationResult> {
  if (!isValidListingId(listingId)) {
    return { ok: false, code: 'NOT_FOUND', message: 'Listing not found.' };
  }
  const existing = getAllListings().find(
    (item) => item.id === listingId && item.status !== 'archived',
  );
  if (!existing || existing.seller.id !== ownerId) {
    return { ok: false, code: 'NOT_FOUND', message: 'Listing not found.' };
  }
  if (existing.status !== 'active' && existing.status !== 'paused') {
    return {
      ok: false,
      code: 'INVALID_TRANSITION',
      message: 'Only active listings can be marked as sold.',
    };
  }

  const updated: ListingDetail = { ...existing, status: 'sold' };
  getListingOverrides().set(existing.id, updated);
  return { ok: true, listing: updated };
}

/**
 * Renews an expired listing owned by `ownerId` back to `pending_review` (DATABASE-classifieds.md Section 4).
 */
export async function renewListing(
  ownerId: string,
  listingId: string,
): Promise<ListingMutationResult> {
  if (!isValidListingId(listingId)) {
    return { ok: false, code: 'NOT_FOUND', message: 'Listing not found.' };
  }
  const existing = getAllListings().find(
    (item) => item.id === listingId && item.status !== 'archived',
  );
  if (!existing || existing.seller.id !== ownerId) {
    return { ok: false, code: 'NOT_FOUND', message: 'Listing not found.' };
  }
  if (existing.status !== 'expired') {
    return {
      ok: false,
      code: 'INVALID_TRANSITION',
      message: 'Only expired listings can be renewed.',
    };
  }

  const updated: ListingDetail = {
    ...existing,
    status: 'pending_review',
    createdAt: new Date().toISOString(),
  };
  getListingOverrides().set(existing.id, updated);
  return { ok: true, listing: updated };
}

/**
 * Soft-deletes a listing owned by `ownerId` by transitioning status to `archived`.
 */
export async function softDeleteListing(
  ownerId: string,
  listingId: string,
): Promise<ListingMutationResult> {
  if (!isValidListingId(listingId)) {
    return { ok: false, code: 'NOT_FOUND', message: 'Listing not found.' };
  }
  const existing = getAllListings().find(
    (item) => item.id === listingId && item.status !== 'archived',
  );
  if (!existing || existing.seller.id !== ownerId) {
    return { ok: false, code: 'NOT_FOUND', message: 'Listing not found.' };
  }

  const updated: ListingDetail = { ...existing, status: 'archived' };
  getListingOverrides().set(existing.id, updated);
  return { ok: true, listing: updated };
}

export function resetListingOverridesForTests(): void {
  getListingOverrides().clear();
}
