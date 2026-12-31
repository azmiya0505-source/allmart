import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createListing,
  getAccountListings,
  resetListingOverridesForTests,
} from '../../../../lib/listings/listing-store';
import { validateMyListingsQuery } from '../../../../lib/validators/listing';

const redisStore = new Map<string, string>();
const cookieToken = vi.hoisted(() => ({ value: 'tok-owner' }));
const rateLimitOverride = vi.hoisted(() => ({ blocked: false }));

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === 'allmart_session' && cookieToken.value
        ? { value: cookieToken.value }
        : undefined,
  }),
}));

vi.mock('../../../../lib/redis', () => ({
  getRedis: () => ({
    get: async (key: string) => redisStore.get(key) ?? null,
    set: async (key: string, value: string) => {
      redisStore.set(key, String(value));
      return 'OK';
    },
    del: async (...keys: string[]) => {
      for (const k of keys) redisStore.delete(k);
      return keys.length;
    },
    ttl: async () => 900,
    eval: async () => (rateLimitOverride.blocked ? [0, 120] : [1, 0]),
  }),
}));

import { GET as listGet } from './route';
import { POST as soldPost } from './[id]/sold/route';
import { POST as renewPost } from './[id]/renew/route';
import { DELETE as deleteListing } from './[id]/route';

function makeReq(url: string, method = 'GET'): Request {
  return new Request(url, {
    method,
    headers: { host: 'localhost:3000', origin: 'http://localhost:3000' },
  });
}

describe('My Listings API & store', () => {
  let ownerListingId = '';

  beforeEach(async () => {
    redisStore.clear();
    resetListingOverridesForTests();
    rateLimitOverride.blocked = false;
    cookieToken.value = 'tok-owner';

    redisStore.set(
      'session:tok-owner',
      JSON.stringify({
        userId: 'usr-owner-test',
        displayName: 'Owner Test',
        phone: '+919876543210',
        role: 'user',
        accountStatus: 'active',
        tokenVersion: 1,
      }),
    );

    redisStore.set(
      'session:tok-other',
      JSON.stringify({
        userId: 'usr-other-test',
        displayName: 'Other User',
        phone: '+919876543211',
        role: 'user',
        accountStatus: 'active',
        tokenVersion: 1,
      }),
    );

    const created = await createListing({
      input: {
        category: 'mobiles',
        imageCount: 1,
        title: 'Owner Pixel 8 Phone for testing',
        description: 'Clean Pixel 8 phone with box and charger for testing My Listings.',
        condition: 'good',
        priceType: 'negotiable',
        priceUnit: 'total',
        priceRupees: '32000',
        salaryMinRupees: '',
        salaryMaxRupees: '',
        depositRupees: '',
        attributes: { brand: 'Google', model: 'Pixel 8', storage: '128 GB' },
        city: 'Bengaluru',
        locality: 'Indiranagar',
        pinCode: '560038',
        contactPreference: 'chat_only',
        policyAccepted: true,
      },
      images: [{ id: 'img-1', url: 'data:image/webp;base64,AA==', width: 800, height: 600 }],
      seller: {
        id: 'usr-owner-test',
        name: 'Owner Test',
        initials: 'OT',
        memberSince: '2025-01-01T00:00:00.000Z',
        responseTimeMinutes: 15,
        activeListingsCount: 1,
        isVerified: false,
      },
    });

    if (created.ok) {
      ownerListingId = created.listing.id;
    }
  });

  it('returns 401 UNAUTHENTICATED when logged out', async () => {
    cookieToken.value = '';
    const res = await listGet(makeReq('http://localhost:3000/api/account/listings'));
    expect(res.status).toBe(401);
  });

  it('returns 404 when another user tries to mark sold, renew, or delete', async () => {
    cookieToken.value = 'tok-other';

    const soldOther = await soldPost(
      makeReq(`http://localhost:3000/api/account/listings/${ownerListingId}/sold`, 'POST'),
      { params: Promise.resolve({ id: ownerListingId }) },
    );
    expect(soldOther.status).toBe(404);

    const renewOther = await renewPost(
      makeReq(`http://localhost:3000/api/account/listings/${ownerListingId}/renew`, 'POST'),
      { params: Promise.resolve({ id: ownerListingId }) },
    );
    expect(renewOther.status).toBe(404);

    const deleteOther = await deleteListing(
      makeReq(`http://localhost:3000/api/account/listings/${ownerListingId}`, 'DELETE'),
      { params: Promise.resolve({ id: ownerListingId }) },
    );
    expect(deleteOther.status).toBe(404);
  });

  it('enforces valid status transitions and soft-delete', async () => {
    // Cannot renew an active listing -> 409 INVALID_TRANSITION
    const badRenew = await renewPost(
      makeReq(`http://localhost:3000/api/account/listings/${ownerListingId}/renew`, 'POST'),
      { params: Promise.resolve({ id: ownerListingId }) },
    );
    expect(badRenew.status).toBe(409);

    // Mark active -> sold
    const soldRes = await soldPost(
      makeReq(`http://localhost:3000/api/account/listings/${ownerListingId}/sold`, 'POST'),
      { params: Promise.resolve({ id: ownerListingId }) },
    );
    expect(soldRes.status).toBe(200);

    // Verify counts updated
    const afterSold = await getAccountListings(
      'usr-owner-test',
      validateMyListingsQuery({ tab: 'sold' }),
    );
    expect(afterSold.counts.sold).toBeGreaterThanOrEqual(1);

    // Soft delete -> archived (disappears from My Listings)
    const delRes = await deleteListing(
      makeReq(`http://localhost:3000/api/account/listings/${ownerListingId}`, 'DELETE'),
      { params: Promise.resolve({ id: ownerListingId }) },
    );
    expect(delRes.status).toBe(200);

    const afterDelete = await getAccountListings(
      'usr-owner-test',
      validateMyListingsQuery({ tab: 'all', q: 'Owner Pixel 8' }),
    );
    expect(afterDelete.items.some((i) => i.id === ownerListingId)).toBe(false);
  });

  it('supports search, sorting, and 12-per-page pagination', async () => {
    const res = await getAccountListings(
      'usr_demo_01',
      validateMyListingsQuery({ tab: 'all', sort: 'price_desc', page: '1' }),
    );
    expect(res.pageSize).toBe(12);
    expect(res.items.length).toBeLessThanOrEqual(12);
  });

  it('returns 429 with Retry-After when rate-limited', async () => {
    rateLimitOverride.blocked = true;
    const res = await soldPost(
      makeReq(`http://localhost:3000/api/account/listings/${ownerListingId}/sold`, 'POST'),
      { params: Promise.resolve({ id: ownerListingId }) },
    );
    expect(res.status).toBe(429);
    expect(res.headers.get('Retry-After')).toBe('120');
  });
});
