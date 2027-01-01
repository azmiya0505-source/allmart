import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGetSessionContext = vi.fn();
const mockVerifySameOrigin = vi.fn();
const mockEnforceAccountRateLimit = vi.fn();

vi.mock('../../../../lib/auth/session', () => ({
  getSessionContext: () => mockGetSessionContext(),
}));

vi.mock('../../../../lib/auth/request-security', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../../lib/auth/request-security')>();
  return {
    ...actual,
    verifySameOrigin: (req: Request) => mockVerifySameOrigin(req),
    enforceAccountRateLimit: (...args: unknown[]) => mockEnforceAccountRateLimit(...args),
  };
});

import { resetDealsForTests, seedDealForTests } from '../../../../lib/orders';
import { POST as postAction } from './[id]/action/route';
import { GET as getOrders } from './route';

describe('API /api/account/orders', () => {
  beforeEach(() => {
    resetDealsForTests();
    vi.clearAllMocks();
    mockVerifySameOrigin.mockReturnValue(true);
    mockEnforceAccountRateLimit.mockResolvedValue(null);
  });

  it('returns 401 when logged out on GET', async () => {
    mockGetSessionContext.mockResolvedValue(null);
    const res = await getOrders(new Request('http://localhost:3000/api/account/orders'));
    expect(res.status).toBe(401);
  });

  it('returns buying and selling deals for authenticated user', async () => {
    mockGetSessionContext.mockResolvedValue({
      userId: 'usr-100',
      displayName: 'Azmi Aayat',
    });
    const res = await getOrders(
      new Request('http://localhost:3000/api/account/orders?tab=selling&status=all'),
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as { ok: boolean; items: unknown[]; counts: { buying: number; selling: number } };
    expect(json.ok).toBe(true);
    expect(json.items.length).toBeGreaterThanOrEqual(8);
    expect(json.counts.buying).toBeGreaterThanOrEqual(8);
  });

  it('returns 404 when a non-participant calls POST action', async () => {
    seedDealForTests({
      id: 'deal-secret-1',
      listingId: 'lst-1001',
      listingTitle: 'iPhone 14',
      listingImageUrl: '/mock-listings/iphone-14.webp',
      listingImageAlt: 'iPhone 14',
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
      timeline: [],
    });

    mockGetSessionContext.mockResolvedValue({
      userId: 'stranger-999',
      displayName: 'Stranger',
    });

    const req = new Request('http://localhost:3000/api/account/orders/deal-secret-1/action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'withdraw' }),
    });
    const res = await postAction(req, { params: Promise.resolve({ id: 'deal-secret-1' }) });
    expect(res.status).toBe(404);
  });

  it('returns 403 when a buyer tries a seller-only action', async () => {
    seedDealForTests({
      id: 'deal-role-1',
      listingId: 'lst-1001',
      listingTitle: 'iPhone 14',
      listingImageUrl: '/mock-listings/iphone-14.webp',
      listingImageAlt: 'iPhone 14',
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
      timeline: [],
    });

    mockGetSessionContext.mockResolvedValue({
      userId: 'buyer-1',
      displayName: 'Rohan',
    });

    const req = new Request('http://localhost:3000/api/account/orders/deal-role-1/action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'accept' }),
    });
    const res = await postAction(req, { params: Promise.resolve({ id: 'deal-role-1' }) });
    expect(res.status).toBe(403);
  });

  it('returns 429 when rate limited', async () => {
    mockGetSessionContext.mockResolvedValue({
      userId: 'buyer-1',
      displayName: 'Rohan',
    });
    mockEnforceAccountRateLimit.mockResolvedValue(
      new Response(JSON.stringify({ ok: false, code: 'RATE_LIMITED', message: 'Too many requests.' }), {
        status: 429,
        headers: { 'Retry-After': '60' },
      }),
    );

    const req = new Request('http://localhost:3000/api/account/orders/deal-role-1/action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'withdraw' }),
    });
    const res = await postAction(req, { params: Promise.resolve({ id: 'deal-role-1' }) });
    expect(res.status).toBe(429);
    expect(res.headers.get('Retry-After')).toBe('60');
  });
});
