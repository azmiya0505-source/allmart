import { beforeEach, describe, expect, it } from 'vitest';
import {
  applyDealTransition,
  getAllowedDealActions,
  getDealsForUser,
  matchesStatusFilter,
  performDealAction,
  resetDealsForTests,
  resolveDealRole,
  seedDealForTests,
  type DealRecord,
} from './index';

function makeDeal(overrides: Partial<DealRecord> = {}): DealRecord {
  return {
    id: 'deal-test-1',
    listingId: 'lst-1001',
    listingTitle: 'iPhone 14 (128 GB, Midnight)',
    listingImageUrl: '/mock-listings/iphone-14.webp',
    listingImageAlt: 'Midnight iPhone 14',
    listingStatus: 'active',
    askingPricePaise: 4200000,
    offeredPricePaise: 3900000,
    city: 'Bengaluru',
    buyerId: 'buyer-1',
    buyerFirstName: 'Rohan',
    sellerId: 'seller-1',
    sellerFirstName: 'Priya',
    status: 'pending',
    buyerConfirmedComplete: false,
    sellerConfirmedComplete: false,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    timeline: [
      {
        id: 'tl-1',
        status: 'pending',
        actorFirstName: 'Rohan',
        amountPaise: 3900000,
        createdAt: '2026-12-01T10:00:00.000Z',
      },
    ],
    ...overrides,
  };
}

describe('lib/orders/transitions', () => {
  it('resolves buyer, seller, and non-participant roles accurately', () => {
    const deal = makeDeal();
    expect(resolveDealRole(deal, 'buyer-1')).toBe('buyer');
    expect(resolveDealRole(deal, 'seller-1')).toBe('seller');
    expect(resolveDealRole(deal, 'stranger-1')).toBeNull();
  });

  it('matches status filters accurately', () => {
    expect(matchesStatusFilter('pending', 'pending')).toBe(true);
    expect(matchesStatusFilter('countered', 'pending')).toBe(true);
    expect(matchesStatusFilter('accepted', 'accepted')).toBe(true);
    expect(matchesStatusFilter('completed', 'completed')).toBe(true);
    expect(matchesStatusFilter('declined', 'closed')).toBe(true);
    expect(matchesStatusFilter('withdrawn', 'closed')).toBe(true);
    expect(matchesStatusFilter('cancelled', 'closed')).toBe(true);
    expect(matchesStatusFilter('expired', 'closed')).toBe(true);
    expect(matchesStatusFilter('accepted', 'closed')).toBe(false);
  });

  it('enforces role-based actions on pending deals', () => {
    const pending = makeDeal({ status: 'pending' });
    expect(getAllowedDealActions(pending, 'buyer')).toEqual(['withdraw']);
    expect(getAllowedDealActions(pending, 'seller')).toEqual(['accept', 'decline', 'counter']);

    const buyerAccept = applyDealTransition(pending, 'buyer-1', 'Rohan', 'accept');
    expect(buyerAccept.ok).toBe(false);
    if (!buyerAccept.ok) expect(buyerAccept.code).toBe('FORBIDDEN_ROLE');

    const sellerWithdraw = applyDealTransition(pending, 'seller-1', 'Priya', 'withdraw');
    expect(sellerWithdraw.ok).toBe(false);
    if (!sellerWithdraw.ok) expect(sellerWithdraw.code).toBe('FORBIDDEN_ROLE');
  });

  it('allows seller to counter and buyer to accept or decline the counter', () => {
    const pending = makeDeal({ status: 'pending' });
    const invalidCounter = applyDealTransition(pending, 'seller-1', 'Priya', 'counter', 0);
    expect(invalidCounter.ok).toBe(false);
    if (!invalidCounter.ok) expect(invalidCounter.code).toBe('INVALID_COUNTER_AMOUNT');

    const countered = applyDealTransition(pending, 'seller-1', 'Priya', 'counter', 40500);
    expect(countered.ok).toBe(true);
    if (!countered.ok) return;

    expect(countered.deal.status).toBe('countered');
    expect(countered.deal.counterPricePaise).toBe(4050000);
    expect(getAllowedDealActions(countered.deal, 'seller')).toEqual([]);
    expect(getAllowedDealActions(countered.deal, 'buyer')).toEqual(['accept', 'decline']);

    const accepted = applyDealTransition(countered.deal, 'buyer-1', 'Rohan', 'accept');
    expect(accepted.ok).toBe(true);
    if (accepted.ok) {
      expect(accepted.deal.status).toBe('accepted');
    }
  });

  it('requires both buyer and seller to confirm completion', () => {
    const accepted = makeDeal({ status: 'accepted' });

    const firstConfirm = applyDealTransition(accepted, 'buyer-1', 'Rohan', 'complete');
    expect(firstConfirm.ok).toBe(true);
    if (!firstConfirm.ok) return;
    expect(firstConfirm.deal.status).toBe('accepted');
    expect(firstConfirm.deal.buyerConfirmedComplete).toBe(true);
    expect(firstConfirm.deal.sellerConfirmedComplete).toBe(false);
    expect(getAllowedDealActions(firstConfirm.deal, 'buyer')).toEqual(['cancel']);
    expect(getAllowedDealActions(firstConfirm.deal, 'seller')).toEqual(['complete', 'cancel']);

    const secondConfirm = applyDealTransition(firstConfirm.deal, 'seller-1', 'Priya', 'complete');
    expect(secondConfirm.ok).toBe(true);
    if (!secondConfirm.ok) return;
    expect(secondConfirm.deal.status).toBe('completed');
    expect(secondConfirm.deal.sellerConfirmedComplete).toBe(true);
    expect(getAllowedDealActions(secondConfirm.deal, 'buyer')).toEqual([]);
  });

  it('blocks actions when listing is sold or removed unless already accepted', () => {
    const soldPending = makeDeal({ status: 'pending', listingStatus: 'sold' });
    expect(getAllowedDealActions(soldPending, 'seller')).toEqual([]);
    const res = applyDealTransition(soldPending, 'seller-1', 'Priya', 'accept');
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe('LISTING_UNAVAILABLE');
  });

  it('rejects transitions on terminal statuses', () => {
    const completed = makeDeal({ status: 'completed' });
    const res = applyDealTransition(completed, 'buyer-1', 'Rohan', 'cancel');
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe('INVALID_TRANSITION');
  });
});

describe('lib/orders/order-store', () => {
  beforeEach(() => {
    resetDealsForTests();
  });

  it('seeds all 8 statuses in both buying and selling tabs for a user', async () => {
    const buying = await getDealsForUser('usr-demo-1', 'Azmi', 'buying', 'all');
    const selling = await getDealsForUser('usr-demo-1', 'Azmi', 'selling', 'all');
    expect(buying.counts.buying).toBeGreaterThanOrEqual(8);
    expect(buying.counts.selling).toBeGreaterThanOrEqual(8);
    expect(buying.items.length).toBe(buying.counts.buying);
    expect(selling.items.length).toBe(selling.counts.selling);
  });

  it('returns NOT_FOUND when another user attempts to mutate a deal', async () => {
    seedDealForTests(makeDeal({ id: 'deal-private-1', buyerId: 'owner-a', sellerId: 'owner-b' }));
    const result = await performDealAction('outsider-z', 'Outsider', 'deal-private-1', 'withdraw');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe('NOT_FOUND');
    }
  });
});
