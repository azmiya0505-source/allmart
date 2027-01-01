import { buildMockDealsForUser } from './mock-orders';
import { applyDealTransition, matchesStatusFilter, resolveDealRole } from './transitions';
import type { DealAction, DealRecord, DealStatusFilter, DealTab, DealTabCounts } from './types';

export interface GetDealsResult {
  readonly items: readonly DealRecord[];
  readonly counts: DealTabCounts;
}

export type PerformDealActionResult =
  | { readonly ok: true; readonly deal: DealRecord }
  | {
      readonly ok: false;
      readonly code:
        | 'NOT_FOUND'
        | 'FORBIDDEN_ROLE'
        | 'INVALID_TRANSITION'
        | 'INVALID_COUNTER_AMOUNT'
        | 'LISTING_UNAVAILABLE';
      readonly message: string;
    };

const globalOrderStore = globalThis as typeof globalThis & {
  __allmartDealsById?: Map<string, DealRecord>;
  __allmartSeededUsers?: Set<string>;
};

function getDealMap(): Map<string, DealRecord> {
  if (!globalOrderStore.__allmartDealsById) {
    globalOrderStore.__allmartDealsById = new Map();
  }
  return globalOrderStore.__allmartDealsById;
}

function getSeededUsers(): Set<string> {
  if (!globalOrderStore.__allmartSeededUsers) {
    globalOrderStore.__allmartSeededUsers = new Set();
  }
  return globalOrderStore.__allmartSeededUsers;
}

function ensureDealsSeeded(userId: string, userFirstName: string): void {
  const seeded = getSeededUsers();
  if (seeded.has(userId)) {
    return;
  }
  seeded.add(userId);
  const map = getDealMap();
  for (const deal of buildMockDealsForUser(userId, userFirstName)) {
    const uniqueKey = `${userId}:${deal.id}`;
    if (!map.has(uniqueKey)) {
      map.set(uniqueKey, { ...deal, id: `${deal.id}-${userId.slice(-4)}` });
    }
  }
}

/**
 * Lists deals for `userId` filtered by tab (`buying` | `selling`) and status filter.
 * TODO: Replace mock store with MongoDB `offers` + `listings` collection queries.
 */
export async function getDealsForUser(
  userId: string,
  userFirstName: string,
  tab: DealTab,
  statusFilter: DealStatusFilter,
): Promise<GetDealsResult> {
  ensureDealsSeeded(userId, userFirstName);

  const allUserDeals = Array.from(getDealMap().values()).filter(
    (deal) => deal.buyerId === userId || deal.sellerId === userId,
  );

  const buyingDeals = allUserDeals.filter((d) => d.buyerId === userId);
  const sellingDeals = allUserDeals.filter((d) => d.sellerId === userId);

  const counts: DealTabCounts = {
    buying: buyingDeals.length,
    selling: sellingDeals.length,
  };

  const tabDeals = tab === 'selling' ? sellingDeals : buyingDeals;
  const items = tabDeals
    .filter((d) => matchesStatusFilter(d.status, statusFilter))
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  return { items, counts };
}

/**
 * Executes a deal transition after verifying participant ownership and role.
 * Returns `404 NOT_FOUND` for deals not belonging to `userId`.
 * TODO: Persist offer state changes and system chat messages in MongoDB transactions.
 */
export async function performDealAction(
  userId: string,
  actorFirstName: string,
  dealId: string,
  action: DealAction,
  counterAmountRupees?: number,
): Promise<PerformDealActionResult> {
  ensureDealsSeeded(userId, actorFirstName);

  const map = getDealMap();
  let matchedKey: string | null = null;
  let existing: DealRecord | null = null;

  for (const [key, deal] of map.entries()) {
    if (deal.id === dealId) {
      matchedKey = key;
      existing = deal;
      break;
    }
  }

  if (!existing || !matchedKey || resolveDealRole(existing, userId) === null) {
    return {
      ok: false,
      code: 'NOT_FOUND',
      message: 'Deal not found.',
    };
  }

  const transition = applyDealTransition(
    existing,
    userId,
    actorFirstName,
    action,
    counterAmountRupees,
  );

  if (!transition.ok) {
    return transition;
  }

  map.set(matchedKey, transition.deal);
  return { ok: true, deal: transition.deal };
}

export function seedDealForTests(deal: DealRecord): void {
  getDealMap().set(deal.id, deal);
}

export function resetDealsForTests(): void {
  getDealMap().clear();
  getSeededUsers().clear();
}
